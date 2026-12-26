---
id: T-237
name: 'A first page that is slow to arrive is blank'
epic: Small clean-ups
type: bug
state: unstarted
priority: low
created: 2026-12-25
completed:
related: [T-234]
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
