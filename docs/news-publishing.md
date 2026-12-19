# News for Unschoolers publishing contract

This section is an extension of directory-driven Markdown and topic hubs, not a new CMS. It is a research digest, not Danii Oliver's personal opinion. No sample or unverified research is included.

## Editorial terminology

Unschooling or self-directed learning is for the person learning. Deschooling is for the parent who is stuck in performance habits related to their schoolish training; it is the process of shedding that paradigm emotionally, behaviorally and psychologically. Keep these distinct in headlines, explanations, implications and topic hubs. Use unschooling when discussing children's learning experiences and environments. Reserve deschooling language and topic-hub links for notes that directly address parents' shedding of school-conditioned performance habits; a finding about children's learning, play, cognition, or environments alone does not qualify.

## One file per development

Place approved research notes in `content/news-for-unschoolers/notes/YYYY-MM-DD-slug.md`. Date = editorial publication date (UTC day), not necessarily the research publication date. The date and slug determine the stable route. Use the existing topic hub slugs when applicable; new descriptive lowercase slugs create new hubs. Do not invent links or attribute findings to the author.

```yaml
---
layout: layouts/research-note.njk
title: "Plain-language research headline"
description: "A concise, accurate summary."
date: 2027-01-01
format: Research Note
permalink: /news-for-unschoolers/2027/01/01/research-headline/
topic_hubs:
  - natural-learning
  - unschooling
  - cognition
sources:
  - title: "Exact source title"
    publisher: "Source publisher or journal"
    url: "https://example.org/replace-with-verified-source"
---
```

Example schema only; do not publish this placeholder. Start each note after its title and publisher byline with `## New Finds That Matter to Unschooling`: the editorial takeaway is the hook, expressed in concrete, reader-friendly language that invites curiosity and sharing. Follow with `## Research Findings`, the research publication date and source type, and a concise account of the research supporting or informing the takeaway. For scholarly arguments or syntheses, identify them accurately rather than implying new empirical findings. The intended reader progression is surprise, curiosity, evidence, understanding, and a desire to share. Do not sensationalize or overstate evidence. Keep the description for SEO and cards, but do not display the study-focused description above the opening takeaway on the note page. Integrate material study qualifications naturally into the finding or relevant interpretation; do not include a separate limitations section or generic disclaimer about whether the research proves unschooling. Identify source type (peer-reviewed study, preprint, reporting, etc.), population, jurisdiction and uncertainty where relevant. Keep interpretations distinct from claims of the research. Cite primary sources where available; use multiple sources when needed. Use links and numbered source references consistently. Avoid attributing AI-generated summaries to Danii Oliver. Attribute all summaries to Unschool Pages News Publisher.

Each proposed post must be presented in full in the weekday Morning Briefing for individual review, with the three decisions Approve publication, Edit, and Pass / Deny. Publish only the exact version individually approved; edits require renewed approval, and passed or denied items stay unpublished and are not resurfaced unless explicitly requested. Silence leaves the note pending. Do not include school-focused research when its relevance to unschooling is merely speculative or an extrapolation from institutional measures.

Before publishing, check dates, source links, exact claims and existing notes for duplicate developments. Do not publish merely to meet a quota. Keep drafts outside the content directory until approved. Never include private briefing material.

The landing page lists the six latest notes and links to nonempty monthly archives. Every note links back to its month, sources, and related topic hubs; the existing topic collection links back to notes. Article JSON-LD contains citation, publisher, topic relationships and the canonical URL. No new author claims are made. The standard, section-specific XML sitemap is available at `/news-for-unschoolers/sitemap.xml`; submit it to Search Console after release. Existing site's URL is used for canonical metadata.

## Build and deployment

- Install from the existing lockfile with `npm ci` (or the existing Vercel package manager with its matching frozen lockfile).
- `npm run build` outputs `_site`; production needs that output directory and the existing Vercel project and custom domain.
- `npm test` runs validation and a temporary fixture-based Eleventy build (does not publish fixtures).
- Vercel's Git integration has previously deployed main. Confirm production branch, install/build command and output directory in its dashboard before release.
- The review branch has a branch-specific Vercel deployment guard; do not remove it on that branch. Do not merge or trigger a deployment until approved.
- Once approved, publish through the authorized GitHub workflow (prefer prepared changes / PR and explicit review until unattended access and policy are proven). A commit to a deployment-enabled production branch may publish immediately.
- Daily briefing scheduling and Substack delivery are separate integration tasks. No new automation, subscription, credentials, or network calls are installed here. The monthly newsletter should select only the most relevant items and link back to the matching month archive.
