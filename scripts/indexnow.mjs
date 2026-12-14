// IndexNow uses a PUBLIC, host-specific verification file. No Bing or Vercel credentials.
// Run only as a release check. This file is never imported by the website or its build.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

export const host = "ckcwoodworks.com";
const origin = "https://" + host;
const proof = "c8c487638c08b3f9ddbf1d5510ffe40c";
const keyLocation = origin + "/" + proof + ".txt";
export const dateFile = "src/lib/seo.ts";
const publicRoute = /^\/(?:about|careers|contact|gallery|portfolio|services(?:\/[a-z0-9-]+)?)?$/;

// Read the site's controlled route/date declarations as data, never as executable code.
export function dates(source) {
  const pairs = [...source.matchAll(/^\s*path:\s*["'](\/[^"']*)["'],\s*lastModified:\s*["'](\d{4}-\d\d-\d\d)["']/gm)];
  const result = new Map();
  for (const [, path, date] of pairs) {
    if (!publicRoute.test(path)) continue;
    assert(!result.has(path), "Duplicate route in " + dateFile);
    assert(new Date(date).toISOString().slice(0, 10) === date, "Invalid lastmod");
    result.set(path, date);
  }
  assert(result.has("/"), "Unexpected date format in " + dateFile);
  return result;
}

export function changed(previous, current) {
  return [...current.keys()].filter(path => !previous.has(path) || current.get(path) > previous.get(path));
}

export function liveDates(xml) {
  const entries = new Map();
  for (const [, block] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
    const date = block.match(/<lastmod>(\d{4}-\d{2}-\d{2})(?:T[^<]+)?<\/lastmod>/)?.[1];
    if (date && loc) entries.set(loc === origin ? origin + "/" : loc, date);
  }
  return entries;
}

const get = url => fetch(url, { redirect: "error", signal: AbortSignal.timeout(10000) });

export async function verifyPage(url, request = get) {
  const response = await request(url);
  assert(response.status === 200 && response.headers.get("content-type")?.includes("text/html"), "Expected HTML at " + url);
  const html = await response.text();
  const canonical = html.match(/<link\b[^>]*\brel="canonical"[^>]*\bhref="([^"]+)"/i)?.[1];
  assert.equal(canonical === origin ? origin + "/" : canonical, url, "Non-canonical " + url);
  const directives = html.match(/<meta\b[^>]*\bname="(?:robots|bingbot)"[^>]*>/gi) ?? [];
  directives.push(response.headers.get("x-robots-tag") || "");
  assert(!/\b(?:noindex|none)\b/i.test(directives.join(" ")), "Indexing disabled at " + url);
}

export async function checkRelease(paths, current, request = get) {
  const targets = [...new Set(paths)];
  for (const path of targets) {
    assert(publicRoute.test(path) && current.has(path), "Expected a public page from " + dateFile);
  }
  const key = await request(keyLocation);
  assert(key.status === 200 && (await key.text()).trim() === proof, "Waiting for production proof");
  const sitemap = await request(origin + "/sitemap.xml");
  assert.equal(sitemap.status, 200, "Cannot read production sitemap");
  const live = liveDates(await sitemap.text());
  for (const path of targets) {
    assert.equal(live.get(origin + path), current.get(path), "Waiting for production date for " + path);
  }
  return targets.map(path => origin + path);
}

export async function notify(paths, current, send, request = get, post = fetch, retries = 0) {
  let urlList;
  for (;;) {
    try {
      urlList = await checkRelease(paths, current, request);
      break;
    } catch (error) {
      if (retries-- <= 0) throw error;
      await delay(10000);
    }
  }
  for (const url of urlList) await verifyPage(url, request);
  console.log(host, "verified production proof and sitemap.", urlList.length, "page(s) checked.");
  if (!send || !urlList.length) return;
  const response = await post("https://api.indexnow.org/indexnow", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(15000),
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key: proof, keyLocation, urlList }),
  });
  assert([200, 202].includes(response.status), "IndexNow HTTP " + response.status);
  console.log("IndexNow HTTP", response.status, urlList);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const current = dates(readFileSync(dateFile, "utf8"));
  const args = process.argv.slice(2);
  const env = process.env;
  if (args[0] === "--release") {
    assert(env.GITHUB_ACTIONS === "true" && env.GITHUB_REPOSITORY === "inlandtide/ckcwebsite");
    assert(env.GITHUB_EVENT_NAME === "push" && env.GITHUB_REF === "refs/heads/main");
    assert(/^[a-f0-9]{40}$/.test(env.PREVIOUS_SHA || ""), "Missing pre-push commit");
    const before = execFileSync("git", ["show", env.PREVIOUS_SHA + ":" + dateFile], { encoding: "utf8" });
    // Vercel regenerates the responsive portfolio images on a cold build.
    // Allow up to seven minutes for the new sitemap to reach the public domain.
    await notify(changed(dates(before), current), current, true, get, fetch, 42);
  } else {
    const send = args[0] === "--send";
    if (send) {
      assert(args.length > 1 && !env.CI && !env.VERCEL, "Send only named, changed pages after a live release");
      args.shift();
    }
    await notify(args.length ? args : [...current.keys()], current, send);
  }
}
