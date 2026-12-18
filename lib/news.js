// News extends the existing directory and topic-hub model.
const SECTION = "/news-for-unschoolers/";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function dateKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("Invalid research note date");
  return date.toISOString().slice(0, 10);
}

function monthLabel(key) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long", year: "numeric", timeZone: "UTC"
  }).format(new Date(key + "-01T00:00:00Z"));
}

function validateNote(item) {
  const data = item.data;
  const path = item.inputPath.replaceAll("\\", "/").replace(/^\.\//, "");
  const fail = message => { throw new Error(path + ": " + message); };
  const match = path.match(/^content\/news-for-unschoolers\/notes\/(\d{4}-\d{2}-\d{2})-([a-z0-9-]+)\.md$/);
  if (!match || !SLUG.test(match[2])) fail("Use notes/YYYY-MM-DD-slug.md");
  const [, day, slug] = match;
  if (!DAY.test(day) || dateKey(day) !== day || dateKey(item.date) !== day) fail("Filename date must match publication date");
  if (!data.date || dateKey(data.date) !== day) fail("Explicit date is required");
  const expected = SECTION + day.slice(0, 7).replace("-", "/") + "/" + day.slice(8) + "/" + slug + "/";
  if (data.permalink !== expected) fail("Expected permalink " + expected);
  for (const key of ["title", "description"]) {
    if (typeof data[key] !== "string" || !data[key].trim()) fail(key + " is required");
  }
  if (data.layout !== "layouts/research-note.njk" || data.format !== "Research Note") fail("Use the research note layout and format");
  if (!Array.isArray(data.topic_hubs) || !data.topic_hubs.length ||
      data.topic_hubs.some(tag => typeof tag !== "string" || !SLUG.test(tag)) ||
      new Set(data.topic_hubs).size !== data.topic_hubs.length) fail("Provide unique topic hub slugs");
  if (!Array.isArray(data.sources) || !data.sources.length) fail("At least one source is required");
  const urls = new Set();
  for (const source of data.sources) {
    if (!source || typeof source.title !== "string" || !source.title.trim() ||
        typeof source.publisher !== "string" || !source.publisher.trim()) fail("Each source needs a title and publisher");
    if (typeof source.url !== "string" || !source.url.startsWith("https://")) fail("Use an HTTPS source URL");
    let url;
    try { url = new URL(source.url); } catch { fail("Invalid source URL"); }
    if (url.protocol !== "https:" || url.username || url.password) fail("Invalid source URL");
    if (urls.has(url.href)) fail("Duplicate source URL");
    urls.add(url.href);
  }
  return item;
}

function notes(items) {
  return items.map(validateNote).sort((a, b) => b.date - a.date || a.url.localeCompare(b.url));
}

function months(items) {
  const grouped = new Map();
  for (const item of notes(items)) {
    const key = dateKey(item.date).slice(0, 7);
    if (!grouped.has(key)) grouped.set(key, {
      key, label: monthLabel(key), url: SECTION + key.replace("-", "/") + "/", items: []
    });
    grouped.get(key).items.push(item);
  }
  return [...grouped.values()];
}

function safeJson(value) {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, char =>
    "\\u" + char.charCodeAt(0).toString(16).padStart(4, "0"));
}

function articleSchema(site, page, title, description, sources, tags) {
  const url = site.url + page.url;
  return safeJson({
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": url + "#article",
    url, headline: title, description,
    datePublished: dateKey(page.date),
    inLanguage: "en",
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    isPartOf: { "@type": "CollectionPage", "@id": site.url + SECTION },
    publisher: { "@type": "Organization", "@id": site.url + "/#publisher", name: site.brand, url: site.url },
    about: tags.map(tag => ({
      "@type": "DefinedTerm", "@id": site.url + "/topics/" + tag + "/",
      name: tag.replaceAll("-", " "), inDefinedTermSet: site.url + "/topics/"
    })),
    citation: sources.map(source => ({
      "@type": "CreativeWork", name: source.title, url: source.url,
      publisher: { "@type": "Organization", name: source.publisher }
    }))
  });
}

module.exports = { SECTION, dateKey, monthLabel, validateNote, notes, months, articleSchema };
