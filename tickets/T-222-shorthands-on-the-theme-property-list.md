---
id: T-222
name: Shorthands are on the list of properties a theme may set
epic: 'Split: safe setup and themes'
type: bug
state: unstarted
priority:
created: 2026-12-22
completed:
related: [T-185, T-206, T-216]
---

## Who it's for and the problem

Theme authors. Themes set longhands only, never a shorthand, wherever CSS has longhands (T-185,
the owner's item 4 of the fourth review; `box-shadow` stays, as browsers have none of its
longhands). Yet 11 properties on the list are shorthands by W3C's data of the specs (`@webref/css`,
found building T-216 step 2): `background-position`, `box-shadow`, `font-synthesis`,
`font-variant`, `line-clamp`, `overflow`, `overflow-clip-margin`, `text-align`,
`text-decoration-skip`, `text-wrap`, `white-space`.

- Three are shorthands in the browsers' data too (`overflow`, `background-position`, `text-wrap`):
  mdn-data lists their longhands in `computed`, and the list's filter (`outByRule`,
  design-system/themeProperties.ts) reads only `initial`.
- The other eight are shorthands only in newer specs: each needs the test that kept `box-shadow`,
  whether browsers have its longhands.

Nothing breaks today: T-216's never-both check counts each as the longhands it sets, and Root and
Dark set none that clash.

## What it should do

The list holds only longhands and the properties CSS doesn't split in browsers, read from data,
never typed by hand. Taking a property off is taking it away from themes (T-206's rule).
