---
id: T-191
name: 'The stylesheet adds the browser prefixes the supported browsers need'
epic: 'Theme and classes'
type: bug
state: unstarted
priority:
created: 2026-12-16
completed:
related: [T-185, T-189]
---

Found while sorting CSS's properties for the theme format (T-185's design, under Properties).

## Who it's for and the problem

Visitors on Safari 17.4–17.6 see no frosted-glass blur where the root theme draws one: Safari
takes `backdrop-filter` unprefixed only from 18, and before that only as `-webkit-backdrop-filter`
(the browsers' support data, 8.1.13), which the stylesheet doesn't write. Themes can't write it
either: the theme format leaves browser-prefixed properties out, one written form for each.

## What it should do

- The stylesheet adds the prefixed spelling a supported browser needs (Safari 17.4, Chrome 118,
  Firefox 146) beside the standard one, from the browsers' support data, as Lightning CSS and
  Autoprefixer do: a theme writes only the standard property.
- Check which other properties themes set need it (`mask-image` came unprefixed in Chrome 120).
