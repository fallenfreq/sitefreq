---
id: T-330
name: The states page shows coming and going
epic: Theme and classes
type: feature
state: done
priority:
created: 2026-12-30
completed: 2026-12-30
related: [T-016, T-334]
---

## Who it's for and the problem

Theme authors. The theme states page shows each class as a still sample. That works for a look
something rests in, but `sf-is-entering` and `sf-is-leaving` (T-016) only mean something as they
are put on or taken off: still, a floating sample shows how it starts coming in or ends going, so
in Root it is blank. A theme author can't see what their motion looks like.

The owner (2026-12-30): "improve the states page that should show a class being added or removed
so you can see the transition of that is what is missing there".

## Suggestion

On the states page, play a class being put on and taken off, so the theme's transition runs, at
least for coming and going. Perhaps for every state too, since a hover or press fades as well.
Question it when it's picked up.

## Agreed (owner, 2026-12-30)

- Every column but "At rest" has a Play button in its heading, in both grids (in "states together"
  a column's class goes on and off over the row's state). It plays the whole column at once.
- A play is the column's look taken off and put back on, whatever that look is: its class, and for
  hover, pressed and keyboard focus the page's stand-in for the pointer or focus, for disabled the
  attribute. From its still look, the look comes off and the page waits for the motion it started
  to end, holds about a second so it can be seen, then puts the look back on and waits again: it
  ends where it started, so nothing jumps (owner, 2026-12-30, after the plan review). Motion that
  never ends (a spinner) isn't waited for, only held.
- The page needn't know a theme's lengths: the browser says when a transition has ended, as Vue's
  transitions wait for it.
- No special handling for `sf-is-entering` and `sf-is-leaving`, and no notice: the page shows what
  the theme's rules do as a class goes on and off, even the halves the app never shows (a thing is
  drawn already wearing `sf-is-entering`, and removed still wearing `sf-is-leaving`).
- Not a loop: motion that plays by itself needs a way to stop it, and would keep the contrast
  check waiting.
- Found while questioning it: tooltips and menus never faded in (T-334).
