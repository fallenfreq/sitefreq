---
id: T-222
name: Shorthands are on the list of properties a theme may set
epic: 'Split: safe setup and themes'
type: bug
state: done
priority:
created: 2026-12-22
completed: 2026-12-28
related: [T-185, T-206, T-216, T-227]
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
never typed by hand.

## Decided (owner, 2026-12-28, after a separate review)

- **Seven go:** `background-position`, `font-synthesis`, `font-variant`, `overflow`, `text-wrap`,
  `white-space`, and `text-box`, which neither W3C's nor MDN's data marks as a shorthand.
- **Five stay**, as browsers lack at least one of their longhands: `box-shadow`, `line-clamp`,
  `overflow-clip-margin`, `text-align`, `text-decoration-skip`.
- **Why it matters:** `text-wrap: balance` from one class undid `white-space: nowrap` from another
  on the same element, with no warning.
- **Accepted, in older Chromes:** 118 to 129 have no `text-wrap-mode` or `text-wrap-style`, so a
  theme's nowrap or balance does nothing there, and `white-space: pre` said as longhands keeps its
  spaces but wraps; 118 to 143 drop a background placed from the right
  or bottom edge (`right 13px`), which `calc(100% - 13px)` says instead.
- **Removed at once, not deprecated first**, as nobody else's themes use them. So a name must be
  deprecated before it's removed only from 1.0.0 (changing-the-vocabulary.md, "Removing or changing
  a name").
- A theme file made before this release is refused at install, whatever it sets, so Lilac's
  `engines` is raised by hand, as 1.0.1. Installing older files stays T-227's, for when others publish themes.

## Going live

Once it's deployed, an admin opens the themes page, takes Root's update (Dark comes with it) and
publishes. Until then nothing changes for visitors, and admin pages say Root has a warning.
