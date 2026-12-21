const fs = require("node:fs");
const path = require("node:path");

function decodeEntities(value) {
  return value.replace(/&(amp|quot|apos|#39|#x27|lt|gt);/gi, (_, name) =>
    ({ amp: "&", quot: '"', apos: "'", "#39": "'", "#x27": "'", lt: "<", gt: ">" })[name.toLowerCase()]);
}

function attr(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return match ? decodeEntities(match[1] ?? match[2] ?? match[3]) : "";
}

function xmlEscape(value) {
  return value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
}

function indexableUrls(results, origin) {
  const urls = new Set();
  const observed = new Set();
  const base = new URL(origin);
  if (base.origin !== origin || base.protocol !== "https:") {
    throw new Error("Discovery requires an HTTPS canonical site origin.");
  }
  for (const result of results) {
    if (!result.outputPath?.endsWith(".html") || !result.url) continue;
    const url = new URL(result.url, origin);
    if (url.origin !== origin || url.search || url.hash || !result.url.startsWith("/")) {
      throw new Error(`Invalid discovery route: ${result.url}`);
    }
    if (observed.has(url.href)) throw new Error(`Duplicate rendered route: ${url.href}`);
    observed.add(url.href);

    const head = String(result.content).match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || "";
    const meta = head.match(/<meta\b[^>]*>/gi) || [];
    const noindex = meta.some(tag =>
      ["robots", "googlebot"].includes(attr(tag, "name").toLowerCase()) &&
      attr(tag, "content").toLowerCase().split(/[\s,]+/).some(v => v === "noindex" || v === "none"));
    if (url.pathname === "/404.html" || noindex) continue;

    const links = (head.match(/<link\b[^>]*>/gi) || [])
      .filter(tag => attr(tag, "rel").toLowerCase().split(/\s+/).includes("canonical"));
    if (links.length !== 1 || attr(links[0], "href") !== url.href) {
      throw new Error(`Missing or mismatched canonical URL for ${result.url}`);
    }
    urls.add(url.href);
  }
  if (!urls.has(origin + "/")) throw new Error("Discovery inventory must include the homepage.");
  return [...urls].sort();
}

function renderSitemap(urls) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(url => '  <url><loc>' + xmlEscape(url) + '</loc></url>').join("\n") +
    '\n</urlset>\n';
}

function writeDiscovery(results, outputDir, origin) {
  const urls = indexableUrls(results, origin);
  const allowed = new Set(urls);
  const robots = results.find(result => result.url === "/robots.txt");
  const rule = "Sitemap: " + origin + "/sitemap.xml";
  if (!robots || !String(robots.content).split(/\r?\n/).includes(rule)) {
    throw new Error("robots.txt must advertise the canonical site sitemap.");
  }
  // Section-specific sitemaps must never advertise a non-indexable route.
  for (const result of results) {
    if (!result.url?.endsWith("/sitemap.xml") || result.url === "/sitemap.xml") continue;
    for (const match of String(result.content).matchAll(/<loc>([^<]+)<\/loc>/g)) {
      if (!allowed.has(decodeEntities(match[1]))) {
        throw new Error(`Section sitemap contains a non-indexable URL: ${match[1]}`);
      }
    }
  }
  fs.writeFileSync(path.join(outputDir, "sitemap.xml"), renderSitemap(urls), "utf8");
  console.log(`[discovery] Generated sitemap.xml with ${urls.length} canonical URLs`);
}
module.exports = { indexableUrls, renderSitemap, writeDiscovery };
