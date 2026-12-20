---
id: T-208
name: Theme values newer than the browser floor are warned about, not refused
epic: Ideas, not decided
type: idea
state: unstarted
priority:
created: 2026-12-20
completed:
related: [T-180, T-189, T-206]
---

## Who it's for and the problem

Theme authors and site owners. A theme value is checked against CSS's own definitions (css-tree),
which say what's valid CSS, not what the browsers Sitefreq supports can do. So a theme can use a
feature newer than the browser floor (Safari 17.4, `client/README.md`), and visitors on older
browsers silently lose it. Raised by the owner, 2026-12-20, during T-206.

## The idea

- The editor offers only what every supported browser has, and the check warns about anything
  newer, which is kept: the author decides whether to use it.
- Never a refusal: a warning on install, in the editor and on every build (T-206's warn and keep).

## How, to settle when it starts

- The owner's suggestion: an older css-tree on purpose, so the editor never offers newer features
  and the check flags them.
- Claude's note: css-tree's list follows when CSS's definitions were written, not when browsers
  shipped them, so no version of it equals what Safari 17.4 can do, and pinning an old one stops
  its fixes. The usual way: state the floor once in Browserslist's form, look each feature up in
  MDN's browser-support data (`@mdn/browser-compat-data`), and filter what the editor offers by
  it. That data covers properties, functions and units well, keywords only in part.
