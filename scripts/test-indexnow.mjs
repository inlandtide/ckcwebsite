import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { host, dateFile, dates, changed, notify } from "./indexnow.mjs";

const live = "https://" + host;
const current = dates(readFileSync(dateFile, "utf8"));
const home = live + "/";
const xml = '<urlset><url><loc>' + home + '</loc><image:loc>https://other.test/photo.jpg</image:loc><lastmod>' + current.get("/") + '</lastmod></url></urlset>';
const html = '<link rel="canonical" href="' + home + '"><meta name="robots" content="index,follow">';
const fake = (sitemap = xml, body = html, headers = {}) => async url => {
  assert.equal(new URL(url).origin, live);
  if (url.endsWith(".txt")) return new Response(new URL(url).pathname.slice(1, -4));
  if (url.endsWith("/sitemap.xml")) return new Response(sitemap);
  assert.equal(url, home);
  return new Response(body, { headers: { "Content-Type": "text/html", ...headers } });
};
const noPost = () => assert.fail("Unexpected IndexNow call");

test("only new pages and increasing lastmod values are eligible", async () => {
  assert(current.has("/services") && current.has("/contact"));
  const before = new Map(current);
  before.set("/", "2020-01-01");
  before.set("/contact", "2099-01-01");
  before.delete("/services");
  assert.deepEqual(changed(before, current).sort(), ["/", "/services"]);
  await notify(changed(current, current), current, true, fake(), noPost);
  await notify(["/"], current, false, fake(), noPost);
});

test("unpublished, stale, redirected, private and noncanonical pages never reach the API", async () => {
  for (const path of ["/lp/picture-frame-moulding", "/api/contact", "/seo-dashboard", "/privacy-policy", "/?email=a", "/#x", "//other.test", "/services/../admin", "/services/unknown"]) {
    await assert.rejects(notify([path], current, true, fake(), noPost), /Expected a public page/);
  }
  for (const request of [
    async () => new Response("incorrect validation file"),
    fake(xml.replace(current.get("/"), "2000-01-01")),
    fake(xml.replace(home, "https://other.test/")),
    fake(xml, html.replace(home, live + "/contact")),
    fake(xml, html.replace("index,follow", "noindex")),
    fake(xml, html, { "X-Robots-Tag": "bingbot: noindex" }),
    async url => url === home ? Response.redirect(live + "/contact") : fake()(url),
  ]) await assert.rejects(notify(["/"], current, true, request, noPost), /Waiting|Non-canonical|disabled|Expected HTML/);
});

test("one deduplicated production request, 200 and 202 accepted, errors reported", async () => {
  for (const status of [200, 202, 403, 429, 500]) {
    let count = 0;
    const post = async (url, options) => {
      count++;
      assert.equal(url, "https://api.indexnow.org/indexnow");
      assert.equal(options.method, "POST");
      assert.equal(options.redirect, "error");
      const payload = JSON.parse(options.body);
      assert.match(payload.key, /^[a-f0-9]{32}$/);
      assert.deepEqual(payload, { host, key: payload.key, keyLocation: home + payload.key + ".txt", urlList: [home] });
      return new Response(null, { status });
    };
    const result = notify(["/", "/"], current, true, fake(), post);
    if (status >= 400) await assert.rejects(result, new RegExp("IndexNow HTTP " + status));
    else await result;
    assert.equal(count, 1);
  }
});
