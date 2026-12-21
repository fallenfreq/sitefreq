---
id: T-117
name: 'A chip''s "chosen" shows only in its look'
epic: Small clean-ups
type: bug
state: unstarted
priority:
created: 2026-11-14
completed:
related: []
---

A chip's "chosen" shows only in its look (`SfChip`'s `selected`): a screen reader can't hear
which size or font is chosen, nor can a check ask for it by role.

Decided (2026-12-21): "pick one" is the row's meaning, not the chip's. One editor component,
`ToolbarOptionRow`, owns a pick-one row on the browser's own radio buttons (a named group, one
Tab stop, arrow keys), each option drawn as a chip. `SfChip` stays a plain chip: `pressed` for
a toggle chip (Somefreq's tag filters), no "chosen" of its own. The first try (chip as
`role="radio"`, groups built by hand in three places, no arrow keys) is not merged.

The colour picker's rows (families with "no colour" first, then shades) are pick-one rows too
and use the same component, each option drawn as a swatch named by its colour. The block type
menu keeps `current`: it's a menu of commands that closes on a pick, where radios would change
the block on every arrow key.

The group is always named for what it sets ("Corners", "Text colour"); a note about its value
("Not a theme size", "Not a theme colour", the chosen colour's name) is its description, read
after the name. The look stays: the one line shown today.
