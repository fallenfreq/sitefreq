---
id: T-279
name: 'A published page rendered on the server'
epic: Editor
type: feature
state: done
priority:
created: 2026-12-27
completed: 2026-12-28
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
page, on a cold start. The free plan gives 10 ms a request. T-278's renderer builds its HTML in a
DOM, which a Worker doesn't have: TipTap's own server rendering uses happy-dom, measured too slow
and too big for a Worker (8–11 ms for the largest test page, 13 MB), so the measurement includes a
light document for it.

- **It fits:** Vue renders the app on the Worker and the browser takes it over (hydration), Vue's
  standard way. The app's start and its router are browser-only today and need making safe for it.
- **It doesn't:** a page's HTML is rendered when it's saved, in the editor's browser, and stored
  (owner, 2026-12-27). Open, to look into before building:
    - **Which pages.** Storing every page's HTML may be an issue (its size, and every page rebuilt
      after each release), so maybe only some pages (owner): chosen how, and what a page with none
      stored answers with (rendered per request where it fits, or the shell as today).
    - **Where and how it's stored**, the best way for this (owner): beside the page in D1, in KV, in
      R2, or Cloudflare's cache; what others do (Ghost keeps an `html` column beside the page, Framer
      renders its most visited pages at publish and the rest on first request, cached).
    - **Rebuilt after a release**, as the site's stylesheet is. For now, opening the admin page after
      a deploy does it; later an admin's update of the platform does it in their browser (owner,
      2026-12-27).

Measured so far (Node on a Mac, orders of size only): the content of the largest test page renders
in 0.3–6 ms; code colours take about 7 ms the first time per language, so they aren't rendered
per request (code with no language isn't coloured: `client/src/config/editor/lowlight.ts`).
Details: `~/cfp-stack-parked/t278-investigation.md`.

## Later

- Code colours in the server's HTML, coloured when a page is saved (not a priority; owner,
  2026-12-27). Until then code shows plain for a moment, then coloured.
- A page description for search results and link previews: a new field, so new vocabulary for the
  owner to decide.
