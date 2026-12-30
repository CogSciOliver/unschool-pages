const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const news = require("../lib/news");
const discovery = require("../lib/discovery");

function fixture(day, slug, title = "Fixture note") {
  const url = "/news-for-unschoolers/" + day.slice(0, 7).replace("-", "/") + "/" + day.slice(8) + "/" + slug + "/";
  return {
    inputPath: "content/news-for-unschoolers/notes/" + day + "-" + slug + ".md",
    date: new Date(day + "T00:00:00Z"),
    url,
    data: {
      date: day, title, description: "Fixture only.", permalink: url,
      layout: "layouts/research-note.njk", format: "Research Note",
      topic_hubs: ["cognition", "play"],
      sources: [{ title: "Fixture source", publisher: "Fixture publisher", url: "https://example.org/" + slug }]
    }
  };
}

test("validation fails closed for malformed note metadata", () => {
  const valid = fixture("2026-12-18", "validated-note");
  assert.equal(news.validateNote(valid), valid);
  for (const invalid of [
    { ...valid.data, sources: [] },
    { ...valid.data, sources: [{ title: "x", publisher: "y", url: "javascript:alert(1)" }] },
    { ...valid.data, sources: [{ title: "x", publisher: "y", url: "https://user:pass@example.org/" }] },
    { ...valid.data, topic_hubs: ["../untrusted"] },
    { ...valid.data, date: "2026-12-19" },
    { ...valid.data, permalink: "/incorrect/" },
    { ...valid.data, layout: "layouts/article.njk" }
  ]) assert.throws(() => news.validateNote({ ...valid, data: invalid }));
});

test("months are ordered newest-first with stable year/month routes", () => {
  const items = [fixture("2026-12-18", "older"), fixture("2027-01-02", "newer"), fixture("2027-01-01", "middle")];
  assert.deepEqual(news.months(items).map(m => [m.label, m.url, m.items.length]), [
    ["January 2027", "/news-for-unschoolers/2027/01/", 2],
    ["December 2026", "/news-for-unschoolers/2026/12/", 1]
  ]);
});

test("JSON-LD escapes closing script sequences and retains source, topic and publisher relationships", () => {
  const item = fixture("2026-12-18", "schema");
  const value = news.articleSchema({ url: "https://example.org", brand: "Example" },
    item, "</script><script>", item.data.description, item.data.sources, item.data.topic_hubs);
  assert(!value.includes("</script>"));
  const parsed = JSON.parse(value);
  assert.equal(parsed.headline, "</script><script>");
  assert.equal(parsed.citation[0].url, item.data.sources[0].url);
  assert.equal(parsed.about[0]["@id"], "https://example.org/topics/cognition/");
  assert.equal(parsed.datePublished, "2026-12-18");
});

test("discovery inventory includes canonical HTML only and rejects broken canonicals", () => {
  const origin = "https://example.org";
  const page = (url, extra = "", canonical = origin + url) => ({
    url, outputPath: url === "/404.html" ? "_site/404.html" : "_site" + url + "index.html",
    content: '<head><link rel="canonical" href="' + canonical + '">' + extra + '</head>'
  });
  const home = page("/");
  assert.deepEqual(discovery.indexableUrls([
    home, page("/new/"), page("/private/", '<meta content="noindex, follow" name="robots">'),
    page("/404.html"), { url: "/robots.txt", outputPath: "_site/robots.txt", content: "" }
  ], origin), [origin + "/", origin + "/new/"]);
  assert.throws(() => discovery.indexableUrls([home, page("/bad/", "", origin + "/wrong/")], origin), /canonical URL/);
  assert.throws(() => discovery.indexableUrls([home, home], origin), /Duplicate rendered route/);
  assert.throws(() => discovery.indexableUrls([page("/new/")], origin), /homepage/);
  assert(discovery.renderSitemap([origin + "/a&b/"]).includes("/a&amp;b/"));
});

test("Eleventy integration: notes, monthly archives, topics, sitemap, SEO and validation", { timeout: 120000 }, () => {
  const root = path.resolve(__dirname, "..");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "unschool-news-test-"));
  try {
    for (const name of ["eleventy.config.js", "package.json", "_data", "_includes", "assets", "content", "topics", "lib", "docs", "index.md", "404.njk", "robots.njk"]) {
      fs.cpSync(path.join(root, name), path.join(temp, name), { recursive: true });
    }
    fs.symlinkSync(path.join(root, "node_modules"), path.join(temp, "node_modules"), "junction");
    const items = [fixture("2026-12-18", "fixture-old"), fixture("2027-01-02", "fixture-new"), fixture("2027-01-01", "fixture-middle")];
    for (const item of items) {
      const target = path.join(temp, item.inputPath);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      // JSON is also valid YAML; this preserves exact strings and arrays.
      const frontmatter = Object.entries(item.data).map(([key, value]) => key + ": " + JSON.stringify(value)).join("\n");
      fs.writeFileSync(target, "---\n" + frontmatter + "\n---\n\n## Finding\n\nFixture only.\n");
    }
    const command = path.join(root, "node_modules", "@11ty", "eleventy", "cmd.cjs");
    const build = () => spawnSync(process.execPath, [command], { cwd: temp, encoding: "utf8", timeout: 100000 });
    const built = build();
    assert.equal(built.status, 0, built.stdout + built.stderr);
    const read = url => fs.readFileSync(path.join(temp, "_site", url.replace(/^\//, ""), "index.html"), "utf8");
    const landing = read(news.SECTION);
    // The landing page lists only the six newest notes; older fixtures can
    // legitimately appear only in their monthly archive as real notes accumulate.
    const expectedLatest = fs.readdirSync(path.join(temp, "content/news-for-unschoolers/notes"))
      .map(name => name.match(/^(\d{4}-\d{2}-\d{2})-([a-z0-9-]+)\.md$/))
      .filter(Boolean)
      .map(([, day, slug]) => ({ day, url: news.SECTION + day.replaceAll("-", "/") + "/" + slug + "/" }))
      .sort((a, b) => b.day.localeCompare(a.day) || a.url.localeCompare(b.url))
      .slice(0, 6)
      .map(item => item.url);
    const actualLatest = Array.from(
      landing.matchAll(/<h3><a href="(\/news-for-unschoolers\/\d{4}\/\d{2}\/\d{2}\/[a-z0-9-]+\/)">/g),
      match => match[1]
    );
    assert.deepEqual(actualLatest, expectedLatest, "Landing page must show exactly the six newest available notes in order");
    assert(landing.includes("/news-for-unschoolers/2027/01/"));
    assert(landing.includes('class="browse-layout news-browse"'));
    assert(landing.includes('class="post-card news-note-card"'));
    assert(!landing.includes('class="post-card notebook-panel"'));
    assert(landing.includes('href="/assets/css/news.css"'));
    const january = read("/news-for-unschoolers/2027/01/");
    assert(january.includes(items[1].url) && january.includes(items[2].url));
    assert(!january.includes(items[0].url));
    assert(january.includes("January 2027 | News for Unschoolers"));
    assert(january.includes('class="browse-layout news-browse"'));
    assert(january.includes('class="post-card news-note-card"'));
    assert(read("/news-for-unschoolers/2026/12/").includes(items[0].url));
    const note = read(items[1].url);
    assert(note.includes(items[1].data.sources[0].url));
    assert(note.includes('class="article research-note"'));
    assert(!note.includes('class="article notebook-page"'));
    assert(read("/start-here/what-is-unschooling/").includes('class="article notebook-page"'));
    assert(fs.existsSync(path.join(temp, "_site/assets/css/news.css")));
    assert(note.includes('href="/topics/cognition/"'));
    assert(note.includes('href="/news-for-unschoolers/2027/01/"'));
    const schema = JSON.parse(note.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1]);
    assert.equal(schema.url, "https://unschoolpages.unschooldiscoveries.com" + items[1].url);
    assert.equal(schema.datePublished, "2027-01-02");
    assert(read("/topics/cognition/").includes(items[1].url));
    assert(read("/start-here/what-is-unschooling/").includes("What is Unschooling") || read("/start-here/what-is-unschooling/").includes("What Is Unschooling"));
    const amaUrl = "/ama/what-changed-the-way-you-thought-about-learning/";
    const methodUrl = "/5-ease-methodology/";
    const base = "https://unschoolpages.unschooldiscoveries.com";
    const ama = read(amaUrl);
    assert(ama.includes('href="' + methodUrl + '"'));
    assert(ama.includes('href="https://substack.com/@savorstudies"'));
    assert(ama.includes('href="' + base + amaUrl + '"'));
    const worldschoolingUrl = "/ama/worldschooling-with-kids-in-the-united-states/";
    const amaIndex = read("/ama/");
    const featuredCard = amaIndex.match(/<article class="post-card notebook-panel is-featured">([\s\S]*?)<\/article>/)?.[1];
    assert(featuredCard?.includes('href="' + amaUrl + '"'), "Original AMA must stay featured");
    assert(!featuredCard.includes(worldschoolingUrl));
    assert(amaIndex.includes('href="' + worldschoolingUrl + '"'));
    assert(read(worldschoolingUrl).includes('href="' + base + worldschoolingUrl + '"'));
    assert(read("/topics/worldschooling/").includes(worldschoolingUrl));
    assert(read("/topics/faq/").includes(amaUrl));
    assert(read("/creator-danii-oliver/manifesto/").includes('href="' + methodUrl + '"'));
    assert(read(methodUrl).includes('href="' + base + methodUrl + '"'));
    const siteSitemap = fs.readFileSync(path.join(temp, "_site/sitemap.xml"), "utf8");
    const locations = Array.from(siteSitemap.matchAll(/<loc>([^<]+)<\/loc>/g), m => m[1]);
    assert.equal(locations.length, new Set(locations).size);
    for (const url of ["/", "/ama/", amaUrl, worldschoolingUrl, methodUrl, "/topics/faq/", "/topics/worldschooling/", items[1].url, "/news-for-unschoolers/2027/01/"]) {
      assert(locations.includes(base + url), "Missing sitemap entry: " + url);
    }
    assert(!locations.includes(base + "/404.html"));
    assert(!locations.includes(base + "/sitemap.xml"));
    const robots = fs.readFileSync(path.join(temp, "_site/robots.txt"), "utf8");
    assert(robots.includes("Sitemap: " + base + "/sitemap.xml"));
    const sitemap = fs.readFileSync(path.join(temp, "_site/news-for-unschoolers/sitemap.xml"), "utf8");
    assert(sitemap.includes(items[1].url) && sitemap.includes("/news-for-unschoolers/2027/01/"));
    assert(!fs.existsSync(path.join(temp, "_site/docs/news-publishing/index.html")));
    // A new route family is discovered with no changes to the sitemap generator.
    const generated = path.join(temp, "fixture-generated.njk");
    const excluded = path.join(temp, "fixture-noindex.njk");
    fs.writeFileSync(generated, [
      "---", "layout: layouts/base.njk", "title: New route family",
      "items: [alpha, beta]", "pagination:", "  data: items", "  size: 1",
      "  alias: item", 'permalink: "/fixture-generated/{{ item }}/"',
      "eleventyExcludeFromCollections: true", "---", "<p>Fixture.</p>"
    ].join("\n"));
    fs.writeFileSync(excluded, [
      "---", "layout: layouts/base.njk", "title: Excluded", "permalink: /fixture-noindex/",
      "noindex: true", "eleventyExcludeFromCollections: true", "---", "<p>Fixture.</p>"
    ].join("\n"));
    const added = build();
    assert.equal(added.status, 0, added.stdout + added.stderr);
    const rootSitemap = () => fs.readFileSync(path.join(temp, "_site/sitemap.xml"), "utf8");
    for (const route of ["/fixture-generated/alpha/", "/fixture-generated/beta/"]) {
      assert(rootSitemap().includes(base + route), "Generated route omitted: " + route);
    }
    assert(read("/fixture-noindex/").includes('content="noindex, follow"'));
    assert(!rootSitemap().includes(base + "/fixture-noindex/"));
    fs.unlinkSync(generated);
    fs.unlinkSync(excluded);
    for (const item of items.filter(item => item.date.getUTCFullYear() === 2027)) {
      fs.unlinkSync(path.join(temp, item.inputPath));
    }
    const removed = build();
    assert.equal(removed.status, 0, removed.stdout + removed.stderr);
    for (const route of ["/fixture-generated/alpha/", "/fixture-generated/beta/", items[1].url, "/news-for-unschoolers/2027/01/"]) {
      assert(!rootSitemap().includes(base + route), "Removed route retained: " + route);
    }
    // A route bypassing the canonical layout fails the production build.
    const invalidRoute = path.join(temp, "fixture-invalid.njk");
    fs.writeFileSync(invalidRoute, "---\nlayout: false\npermalink: /fixture-invalid/\n---\n<html><head></head><body>Fixture</body></html>");
    const invalid = build();
    assert.notEqual(invalid.status, 0);
    assert((invalid.stdout + invalid.stderr).includes("Missing or mismatched canonical URL"));
    fs.unlinkSync(invalidRoute);
    fs.writeFileSync(path.join(temp, items[0].inputPath), fs.readFileSync(path.join(temp, items[0].inputPath), "utf8").replace(/^sources:.*$/m, "sources: []"));
    const rejected = build();
    assert.notEqual(rejected.status, 0);
    assert((rejected.stdout + rejected.stderr).includes("At least one source is required"));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
