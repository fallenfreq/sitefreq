---
id: T-279
name: 'A published page rendered on the server'
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-278]
---

## Why

Every address gets the same shell holding only "Loading…": the page is drawn once the app's code
runs in a browser. The main AI crawlers (GPTBot, ClaudeBot, PerplexityBot) don't run JavaScript
(https://vercel.com/blog/the-rise-of-the-ai-crawler), so an AI fetching a page sees nothing, and a
search engine has to run the app to see it. The title is always the site's, and a page that isn't
there answers 200.

## What it does

A page's address answers with the page in its HTML:

- its content and links (the nav, collection cards), drawn by T-278's component;
- a title of its own, a canonical link (a page in a sheet points to its own address) and Open
  Graph tags (title, image, address);
- a 404 status for a page that isn't there;
- `sitemap.xml` and `robots.txt`.

Not "dynamic rendering" (rendering only for bots): Google calls it a workaround, not a solution
(https://developers.google.com/search/docs/crawling-indexing/javascript/dynamic-rendering). Not
`llms.txt`: no major crawler is confirmed to read it.

## How

Decided by a measurement first: the CPU time of a Worker rendering the app with the largest test
page, on a cold start. The free plan gives 10 ms a request.

- **It fits:** Vue renders the app on the Worker and the browser takes it over (hydration), Vue's
  standard way. The app's start and its router are browser-only today and need making safe for it.
- **It doesn't:** each page's HTML is rendered when it's saved, in the editor's browser, and stored,
  rebuilt after each release by the next admin to open the site, as the site's stylesheet is.

Measured so far (Node on a Mac, orders of size only): the content of the largest test page renders
in 0.3–6 ms; code colours take about 7 ms the first time per language, so they aren't rendered
per request (code with no language isn't coloured: `client/src/config/editor/lowlight.ts`).
Details: `~/cfp-stack-parked/t278-investigation.md`.

## Later

- Code colours in the server's HTML, coloured when a page is saved (not a priority; owner,
  2026-12-27). Until then code shows plain for a moment, then coloured.
- A page description for search results and link previews: a new field, so new vocabulary for the
  owner to decide.
