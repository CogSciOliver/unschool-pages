# External Discoverability engineering contract

**Status: MANDATORY — implemented and enforced by the production build.**

External Discoverability is a first-class engineering domain alongside architecture, routing, content modeling, and deployment. Every new route family and every publication release must satisfy this contract. Canon ZIP incorporation remains a separate, author-controlled maintenance step.

## Ontology

- **Content item:** an authored source document, not necessarily a discoverable route.
- **Rendered route:** an addressable HTML output of a full site build, including standalone and paginated pages, regardless of collection membership.
- **Indexable route:** a rendered public HTML route with one matching, absolute HTTPS canonical URL, excluding explicit `noindex` and the not-found page. Access control is a separate concern; `noindex` is not security.
- **Discovery artifact:** a generated public sitemap describing the indexable route inventory; `robots.txt` advertises it.
- **Deployment:** a successfully built and published revision. Search-engine crawling, indexing and ranking are external states, not guaranteed by deployment.

Relationship: source or generated route → rendered route → indexability decision → canonical URL → sitemap entry.

## Build and deployment invariants

- Every full filesystem build derives the root sitemap from Eleventy's complete rendered HTML result inventory, not selected content collections or a list of directories.
- New and removed routes change the resulting sitemap automatically. No generated sitemap is committed or maintained by hand.
- Include standalone pages, section landings, articles, AMA, topic pages, pagination and monthly archives under the same rules.
- Exclude explicit `noindex` routes, 404, non-HTML files and unpublished content that was not rendered. Published content intentionally kept accessible but not indexable must declare `noindex: true`.
- Fail a full build for missing/mismatched canonicals, duplicate routes, a missing homepage, a missing sitemap advertisement in robots.txt, or a section sitemap that references a route absent from the indexable inventory.
- Production must use a full build; incremental development previews do not regenerate discovery artifacts.
- The existing Git-to-Vercel build runs this contract on each deployed commit. Do not deploy stale output from a prior build.
- Release verification: confirm the deployed root sitemap and robots.txt respond successfully, newly published URLs are present, and retired routes are absent. Monitor submitted sitemap and indexing in the domain's search-console account separately.

## Regression tests

`pnpm test` covers sitemap completeness, unique URLs, canonical checks, noindex/404 exclusion, addition and retirement of a previously unknown paginated route family, and removal of a generated monthly archive. `pnpm build` enforces the discovery invariants on every full build.

## Canon incorporation

The September 2026 canon's architecture listed a sitemap generator as not implemented. The distinction between published content and indexable public routes was not a binding build requirement.

Update these authoritative canon sections when formalizing this implementation:
- `canon/architecture.md`: add the external discovery subsystem; change the obsolete "not implemented" sitemap item.
- `canon/content-model.md`: distinguish authored content, rendered route and indexability; document Boolean `noindex` as an optional route-level field (not access control).
- `canon/routing.md`: require a unique canonical identity for every indexable route, independent of collection membership.
- `canon/decisions.md`: record automatic build-derived sitemap generation as the accepted design.
- `instructions/adding-a-route.md`: require testing discovery for new route families and explicit indexability decisions.
- `instructions/deployment-workflow.md`: add the discovery build/release gates and post-deployment verification.


### Author-controlled canon amendment

Run the following from the root of the extracted engineering canon (the directory containing `canon/` and `instructions/`). It adds the binding engineering domain and integrates its rules into the affected canon files without replacing any unrelated content. Re-zip and replace the authoritative canon using the established author-controlled workflow.

```bash
python3 - <<'PYTHON'
from pathlib import Path

# Each heading is deliberately unique, so rerunning is safe.
sections = {
    "canon/architecture.md": (
        "## External Discoverability (mandatory engineering domain)",
        "External Discoverability is a first-class engineering domain alongside architecture, routing, content modeling, and deployment. Every full production build MUST generate a root sitemap from the complete rendered, indexable canonical HTML route inventory. robots.txt MUST advertise the sitemap. This supersedes the earlier unimplemented-sitemap status."
    ),
    "canon/content-model.md": (
        "## External discoverability and indexability",
        "An authored content item and an indexable public route are distinct concepts. Standalone destinations, section landings and generated or paginated routes have canonical identities independent of collection membership. Optional Boolean noindex: true excludes a rendered route from discovery artifacts and emits a robots meta directive; it is not access control."
    ),
    "canon/routing.md": (
        "## External discoverability acceptance criteria",
        "Every indexable public HTML route MUST have exactly one absolute HTTPS canonical URL matching its rendered route. New and removed routes MUST be reflected automatically in the root sitemap. Duplicate routes, missing or mismatched canonicals, absent homepage and inconsistent section sitemaps block a full production build."
    ),
    "canon/decisions.md": (
        "## External Discoverability — MANDATORY",
        "Decision: automatic root sitemap generation from the complete rendered route inventory on every full filesystem build. Do not maintain hand-written URL lists or enumeration of publication sections. Search-engine crawl, indexing and ranking remain distinct external states, not a consequence guaranteed by publishing."
    ),
    "instructions/adding-a-route.md": (
        "## Mandatory discovery check for new routes",
        "Determine whether the route is publicly indexable and whether explicit noindex is appropriate. Verify canonical identity and automatic sitemap inclusion or exclusion. A new route family MUST NOT require editing the root sitemap generator."
    ),
    "instructions/deployment-workflow.md": (
        "## Mandatory External Discoverability release gate",
        "Use a full pnpm build for production, including Git-to-Vercel deployments. A discovery validation failure blocks release. Verify robots.txt and sitemap.xml after deployment, including new and removed canonical URLs. Monitor indexing separately in the authorized search-console account. Never commit generated sitemap output or deploy stale output."
    ),
}
for filename, (heading, rule) in sections.items():
    path = Path(filename)
    content = path.read_text()
    if filename == "canon/architecture.md":
        content = content.replace("- a sitemap generator\n", "")
    if heading not in content:
        content = content.rstrip() + "\n\n" + heading + "\n\n" + rule + "\n"
    path.write_text(content)
PYTHON
```
