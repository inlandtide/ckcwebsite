import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { after, test } from "node:test";
import { createServer } from "vite";

// Exercise the built HTML that crawlers actually receive, not just JS helpers.
// Run after pnpm build.
const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
after(() => server.close());
const { seoPages, renderSeoHead, SITE_ORIGIN } = await server.ssrLoadModule("/src/lib/seo.ts");
const readPage = (path) => readFile(`dist/${path === "/" ? "index" : path.slice(1)}.html`, "utf8");
const meta = (html, name) => html.match(new RegExp(`(?:name|property)="${name}" content="([^"]+)"`))?.[1];
const graph = (html) => JSON.parse(html.match(/<script data-seo type="application\/ld\+json">(.*?)<\/script>/s)[1])["@graph"];

test("every sitemap page serves unique, indexable metadata and prerendered content", async () => {
  const sitemap = await readFile("dist/sitemap.xml", "utf8");
  assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]), seoPages.map((page) => SITE_ORIGIN + page.path));
  const titles = new Set();
  const descriptions = new Set();
  for (const page of seoPages) {
    const html = await readPage(page.path);
    assert.equal((html.match(/<title\b/g) ?? []).length, 1, page.path);
    assert.equal((html.match(/rel="canonical"/g) ?? []).length, 1, page.path);
    assert.ok(html.includes(`rel="canonical" href="${SITE_ORIGIN}${page.path}"`), page.path);
    assert.match(meta(html, "robots"), /^index, follow/);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, page.path);
    assert.match(html, /<main\b/);
    titles.add(html.match(/<title[^>]*>(.*?)<\/title>/)[1]);
    descriptions.add(meta(html, "description"));
  }
  assert.equal(titles.size, seoPages.length);
  assert.equal(descriptions.size, seoPages.length);
});

test("the canonical gallery lists each original public project image once", async () => {
  const { galleryImages } = await server.ssrLoadModule("/src/entry-server.tsx");
  const sitemap = await readFile("dist/sitemap.xml", "utf8");
  assert.ok(sitemap.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'));
  const pages = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].filter(([entry]) => entry.includes("<image:loc>"));
  assert.equal(pages.length, 1);
  assert.ok(pages[0][0].includes("<loc>" + SITE_ORIGIN + "/gallery</loc>"));
  const images = [...pages[0][0].matchAll(/<image:loc>(.+?)<\/image:loc>/g)].map(([, src]) => src.replaceAll("&amp;", "&"));
  assert.ok(images.length > 0);
  assert.deepEqual(images, [...new Set(galleryImages.map(({ src }) => new URL(src, SITE_ORIGIN).href))]);
  for (const image of images) {
    const url = new URL(image);
    assert.equal(url.origin, SITE_ORIGIN);
    assert.ok((await stat("dist" + decodeURIComponent(url.pathname))).size > 0, image);
  }
});

test("the homepage connects the residential division to its existing business identity", async () => {
  const html = await readPage("/");
  const company = graph(html).find((node) => node["@id"] === SITE_ORIGIN + "/#business");
  assert.deepEqual(company.sameAs, ["https://maps.apple.com/place?place-id=I89DC8E7C3158F803"]);
  assert.equal(company.subOrganization["@id"], "https://mouldingstl.com/#business");
  assert.ok(html.includes('href="' + company.subOrganization.url + '"'));
});

test("social images exist, stay below 1 MB, and agree with page and service structured data", async () => {
  for (const page of seoPages) {
    const html = await readPage(page.path);
    const imageUrl = meta(html, "og:image");
    const image = new URL(imageUrl);
    assert.equal(image.origin, SITE_ORIGIN);
    assert.ok((await stat(`public${image.pathname}`)).size < 1_000_000, page.path);
    assert.equal(meta(html, "twitter:image"), imageUrl);
    assert.equal(meta(html, "twitter:image:alt"), meta(html, "og:image:alt"));
    const nodes = graph(html);
    const webpage = nodes.find((node) => node["@id"] === `${SITE_ORIGIN}${page.path}#webpage`);
    assert.equal(webpage.primaryImageOfPage.url, imageUrl);
    assert.equal(webpage.primaryImageOfPage.width, Number(meta(html, "og:image:width")));
    assert.equal(webpage.primaryImageOfPage.height, Number(meta(html, "og:image:height")));
    assert.equal(webpage.primaryImageOfPage.encodingFormat, meta(html, "og:image:type"));
    if (page.service) {
      const service = nodes.find((node) => node["@type"] === "Service");
      assert.equal(service.image.url, imageUrl);
      assert.equal(webpage.mainEntity["@id"], service["@id"]);
      assert.equal(service.provider["@id"], `${SITE_ORIGIN}/#business`);
    }
    const breadcrumbs = nodes.find((node) => node["@type"] === "BreadcrumbList");
    if (page.path !== "/") {
      assert.equal(breadcrumbs.itemListElement.at(-1).item, SITE_ORIGIN + page.path);
      assert.equal(webpage.breadcrumb["@id"], breadcrumbs["@id"]);
    }
  }
});

test("query and slash variants retain the canonical page; missing routes stay noindex", async () => {
  for (const page of seoPages) {
    assert.equal(renderSeoHead(`${page.path === "/" ? "" : page.path}/?utm_source=test#section`), renderSeoHead(page.path));
  }
  const missing = await readPage("/404");
  assert.equal(meta(missing, "robots"), "noindex, follow");
  assert.ok(!missing.includes('rel="canonical"'));
});

test("the duplicate-domain redirect is permanent, host-scoped, and keeps the requested path", async () => {
  const config = JSON.parse(await readFile("vercel.json", "utf8"));
  const redirect = config.redirects.find((rule) => rule.has?.some((condition) => condition.type === "host"));
  assert.equal(redirect.permanent, true);
  assert.equal(redirect.source, "/:path*");
  assert.equal(redirect.destination, `${SITE_ORIGIN}/:path*`);
  const host = new RegExp(`^(?:${redirect.has[0].value})$`);
  assert.ok(host.test("ckc.mouldingstl.com"));
  assert.ok(!host.test("ckcwoodworks.com"));
  assert.ok(!host.test("preview.vercel.app"));
});

test("homepage prioritizes the hero and defers gallery downloads; fonts are discoverable from HTML", async () => {
  const html = await readPage("/");
  const images = [...html.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
  const hero = images.find((image) => image.includes('class="home-hero__image"'));
  assert.match(hero, /fetchPriority="high"/);
  assert.ok(!hero.includes('loading="lazy"'));
  assert.match(hero, /sizes="100vw"/);
  const head = html.slice(0, html.indexOf("</head>"));
  const hint = head.match(/<link\b(?=[^>]*type="image\/avif")[^>]+>/i)?.[0];
  const source = html.match(/<source\b[^>]*srcSet="([^"]+\.avif [0-9]+w)"[^>]*>/i);
  assert.ok(hint && source && hint.includes(source[1]), "Preload the same AVIF candidates that the hero displays");
  assert.ok(head.indexOf(hint) < head.indexOf('as="font"'));
  assert.ok(head.includes("<style>") && !head.includes('rel="stylesheet"'));
  for (const image of images.filter((image) => !image.includes('alt="CKC Woodworks"') && image !== hero)) {
    assert.match(image, /loading="lazy"/);
  }
  assert.ok(!html.includes('rel="preload" as="image" href="/media/commercial-environments-hero-original'));
  assert.match(html, /rel="preload" href="\/fonts\/source-sans-3-normal-[^"]+" as="font"/);
  assert.ok(!html.includes("fonts.googleapis.com"));
  assert.ok(!html.includes("fonts.gstatic.com"));
});

test("responsive variants preserve photo proportions and offer small mobile downloads", async () => {
  const { default: sharp } = await import("sharp");
  const manifest = JSON.parse(await readFile("src/lib/generated-images.json", "utf8"));
  for (const [source, photo] of Object.entries(manifest)) {
    assert.ok(!/logo|certification/i.test(source), source);
    for (const variant of photo.variants) {
      const metadata = await sharp(`dist${variant.src}`).metadata();
      assert.equal(metadata.format, "webp");
      assert.equal(metadata.width, variant.width);
      assert.ok(Math.abs(metadata.height - variant.width * photo.height / photo.width) <= 1, source);
      assert.ok(metadata.width <= photo.width, source);
    }
  }
  const largePng = manifest["/media/commercial-environments-hero-original_086df75f.png"];
  assert.ok(largePng.variants.find((variant) => variant.width === 640).bytes < 100_000);

  // The reviewed portrait thumbnail required roughly 650px on a mobile DPR
  // screen, previously forcing a 960px download. Preserve quality while
  // offering an intermediate candidate with a materially smaller transfer.
  const lounge = manifest["/media/img-1911_ff0eed24.jpg"];
  const mobile = lounge.variants.find((variant) => variant.width === 768);
  const previous = lounge.variants.find((variant) => variant.width === 960);
  assert.ok(mobile.bytes < previous.bytes * .8, "The mobile thumbnail should save at least 20% without lowering encoding quality");

  for (const page of seoPages) {
    const html = await readPage(page.path);
    for (const [image] of html.matchAll(/<img\b[^>]*>/g)) {
      if (!image.includes('/media/responsive/')) continue;
      if (image.includes('loading="lazy"')) assert.match(image, /sizes="auto, /, page.path);
      else assert.ok(!image.includes('sizes="auto'), page.path);
    }
  }
});


test("people structured data describes the existing About team only", async () => {
  const html = await readPage("/about");
  const nodes = graph(html);
  const people = nodes.filter((node) => node["@type"] === "Person");
  const team = html.match(/<section class="team-section[\s\S]*?<\/section><\/div><\/section>/)?.[0];
  assert.ok(team, "The visible team section must exist");
  assert.equal(people.length, (team.match(/class="team-card"/g) ?? []).length);
  assert.equal(new Set(people.map((person) => person["@id"])).size, people.length);
  for (const person of people) {
    assert.ok(team.includes(person.name), person.name);
    assert.ok(team.includes(person.jobTitle), person.name);
    assert.equal(person.worksFor["@id"], `${SITE_ORIGIN}/#business`);
  }
  for (const page of seoPages.filter((page) => page.path !== "/about")) {
    assert.ok(!graph(await readPage(page.path)).some((node) => node["@type"] === "Person"));
  }
});

test("every rendered image has dimensions matching its original asset or responsive photo", async () => {
  const { default: sharp } = await import("sharp");
  const cache = new Map();
  for (const page of seoPages) {
    const html = await readPage(page.path);
    for (const [image] of html.matchAll(/<img\b[^>]*>/g)) {
      const src = image.match(/\bsrc="([^"]+)"/)[1];
      const width = Number(image.match(/\bwidth="([^"]+)"/)?.[1]);
      const height = Number(image.match(/\bheight="([^"]+)"/)?.[1]);
      assert.ok(width > 0 && height > 0, `${page.path}: ${src}`);
      if (!cache.has(src)) cache.set(src, await sharp(`dist${src}`).metadata());
      const actual = cache.get(src);
      assert.ok(Math.abs(width / height - actual.width / actual.height) < .01, src);
    }
  }
});

test("AI directory links resolve to canonical pages and sitemap dates match tracked updates", async () => {
  const llms = await readFile("dist/llms.txt", "utf8");
  assert.ok(llms.startsWith("# CKC Woodworks\n\n> "));
  const links = [...llms.matchAll(/^- \[[^\]]+\]\((https:[^)]+)\): /gm)].map((match) => match[1]);
  assert.deepEqual(links.toSorted(), seoPages.map((page) => SITE_ORIGIN + page.path).toSorted());
  const sitemap = await readFile("dist/sitemap.xml", "utf8");
  assert.equal(sitemap.trim(), (await readFile("public/sitemap.xml", "utf8")).replace(/\r\n/g, "\n").trim());
  for (const page of seoPages) {
    assert.match(page.lastModified, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Date.parse(page.lastModified) <= Date.now());
    assert.ok(sitemap.includes(`<loc>${SITE_ORIGIN}${page.path}</loc><lastmod>${page.lastModified}</lastmod>`));
    assert.ok((await readPage(page.path)).includes(`rel="describedby" href="${SITE_ORIGIN}/llms.txt"`));
  }
});

test("Careers prioritizes Plant Foreman with sourced requirements and email applications", async () => {
  const html = await readPage("/careers");
  const hero = html.match(/<section class="page-hero page-hero--careers careers-feature">[\s\S]*?<\/section>/)?.[0];
  assert.ok(hero, "The featured Careers hero must exist");
  assert.match(hero, /Now hiring/);
  assert.match(hero, /<h1>Plant<br\/><em>Foreman\.<\/em><\/h1>/);
  assert.match(hero, /mailto:info@ckcwoodworks\.com\?subject=Plant%20Foreman/);
  assert.match(hero, /href="#plant-foreman"/);
  assert.match(html, /id="plant-foreman"/);
  assert.match(html, /<h2 id="plant-foreman-heading">Plant<br\/><em>Foreman<\/em><\/h2>/);
  assert.match(html, /Five or more years/);
  assert.match(html, /at least two years leading a shop crew/);
  assert.match(html, /Occasional Friday shifts are scheduled when project deadlines require them/);
  assert.match(html, /1750 Salzman Ave/);
  assert.match(html, /Four 10-hour shifts/);
  assert.ok(html.indexOf('id="plant-foreman"') < html.indexOf("Bench Hand / Cabinet Maker"));
  const visibleMain = html.match(/<main\b[\s\S]*?<\/main>/)?.[0];
  assert.ok(visibleMain && !visibleMain.includes("314-383-8222"), "The visible phone number stays on the Contact page only");
  assert.match(meta(html, "description"), /hiring a Plant Foreman/);
  assert.match(await readPage("/about"), /Now hiring · Featured opening/);
});
