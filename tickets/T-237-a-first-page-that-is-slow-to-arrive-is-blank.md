---
id: T-237
name: 'A first page that is slow to arrive is blank'
epic: Small clean-ups
type: bug
state: started
priority: low
created: 2026-12-25
completed:
related: [T-234, T-280]
---

## What happens

On a first load, nothing shows where the page goes until its code has arrived. Slow, that's a blank
page with nothing to say it's loading; in the editor, which hides the site's header, the whole screen.
The editor's own "Loading editor…" comes only after its code has.

## What should happen

A page that takes a while says it's loading. To find out first: which step was slow in the run below,
whose requests were all answered, and how long a first load takes on a slow phone.

## How to see it

Slow the network in the browser's tools and open `/editor`. In WebKit, 1 load of `/editor/stored` in
1,000 took between 5 and 13 seconds with no slowing (2026-12-25), four browsers at a time. The same
fails about 1 in 300 of the editor's browser checks, "element(s) not found". One check run 40 times in
each browser and theme, four at a time, failed so twice, both in WebKit (2026-12-26).

## Found (2026-12-27)

On a slow phone (Chrome: 150 ms round trip, 1.6 Mbps, CPU 4x slower), every page was blank until
the app's code arrived (3.1 s), the editor until its own code had too (7.0 s); the icon font
shares the connection (T-280). The rare slow load didn't come back in 2,500 loads (slowest 2.0 s).
Now a first page says "Loading…" from 200 ms until it's drawn: the site's page until the app
starts (docs/sites.md, "Its page"), then the app (client/README.md, "The first page"). If the
app's code doesn't load or the app stops before it starts, the site's page says it couldn't load,
in the app's words, in place of a "Loading…" that would never end. Accepted limit: a script Cloudflare adds
at the site's address that loads and then throws says so too until the app replaces it. With the
code held, Playwright's WebKit drew nothing until it arrived; real Safari not yet tried.
