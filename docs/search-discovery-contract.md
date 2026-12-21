# External discovery engineering contract

Implemented in the site build. Proposed for incorporation into the engineering canon.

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
