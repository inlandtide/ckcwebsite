import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { createServer } from "vite";

// Use the actual React page components so search engines and visitors receive
// the same content even before JavaScript runs.
const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
try {
  const { render, renderSeoHead, seoPages, SITE_ORIGIN, galleryImages } = await server.ssrLoadModule("/src/entry-server.tsx");
  const template = await readFile(resolve("dist/index.html"), "utf8");
  const seoMarker = /<!--seo-start-->[\s\S]*?<!--seo-end-->/;
  if (!seoMarker.test(template) || !template.includes('<div id="root"></div>')) {
    throw new Error("Prerender requires the SEO markers and an empty root in the built HTML template.");
  }

  for (const path of [...seoPages.map((page) => page.path), "/404"]) {
    let markup = render(path);
    let pageTemplate = template;
    if (path === "/") {
      // Discover the responsive hero before fonts and scripts. Keep React's
      // format and size hints intact so the preload and picture use one request.
      const heroHint = markup.match(/<link\b(?=[^>]*\bas="image")(?=[^>]*\bfetchPriority="high")[^>]*>/i)?.[0];
      if (!heroHint) throw new Error("Missing homepage hero preload");
      markup = markup.replace(heroHint, "");
      pageTemplate = pageTemplate.replace(/(<meta name="viewport"[^>]*>)/, (_, viewport) => viewport + "\n    " + heroHint);
      // The homepage can paint from its first response. Other entry pages
      // continue to share the cacheable stylesheet built by Vite.
      const stylesheet = pageTemplate.match(/<link rel="stylesheet" crossorigin href="(\/assets\/[^"]+\.css)">/);
      if (!stylesheet) throw new Error("Missing built homepage stylesheet");
      const css = await readFile(resolve("dist", stylesheet[1].slice(1)), "utf8");
      pageTemplate = pageTemplate.replace(stylesheet[0], () => `<style>${css}</style>`);
    }
    const html = pageTemplate
      .replace(seoMarker, () => renderSeoHead(path))
      .replace('<div id="root"></div>', () => `<div id="root">${markup}</div>`);
    const destination = resolve("dist", path === "/" ? "index.html" : `${path.slice(1)}.html`);
    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, html);
  }

  // Use original project photos, including collections opened by interaction.
  // Keep every collection under the canonical gallery, without filter URLs.
  const galleryPhotos = [...new Set(galleryImages.map(({ src }) => {
    const url = new URL(src, SITE_ORIGIN);
    if (url.origin !== SITE_ORIGIN || url.search || url.hash) throw new Error("Invalid gallery URL: " + src);
    return url.href.replaceAll("&", "&amp;");
  }))].map((src) => "    <image:image><image:loc>" + src + "</image:loc></image:image>");
  const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'
    + seoPages.map((page) => {
      const images = page.path === "/gallery" ? "\n" + galleryPhotos.join("\n") + "\n  " : "";
      return `  <url><loc>${SITE_ORIGIN}${page.path}</loc><lastmod>${page.lastModified}</lastmod>${images}</url>`;
    }).join("\n")
    + "\n</urlset>\n";
  await writeFile(resolve("dist/sitemap.xml"), sitemap);
  const pageLink = (page) => `- [${page.name}](${SITE_ORIGIN}${page.path}): ${page.description}`;
  const llms = [
    "# CKC Woodworks",
    "",
    `> ${seoPages[0].description}`,
    "",
    "## Company and contact",
    ...seoPages.filter((page) => ["/", "/about", "/contact"].includes(page.path)).map(pageLink),
    "",
    "## Commercial woodwork services",
    ...seoPages.filter((page) => page.path === "/services" || page.service).map(pageLink),
    "",
    "## Project examples",
    ...seoPages.filter((page) => ["/portfolio", "/gallery"].includes(page.path)).map(pageLink),
    "",
    "## Optional",
    ...seoPages.filter((page) => page.path === "/careers").map(pageLink),
    "",
  ].join("\n");
  await writeFile(resolve("dist/llms.txt"), llms);

  console.log(`Prerendered ${seoPages.length} indexable pages and a noindex 404 page.`);
} finally {
  await server.close();
}
