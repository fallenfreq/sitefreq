---
id: T-315
name: 'A form for saved data'
epic: 'Split: setting up a site'
type: feature
state: unstarted
priority: low
created: 2026-12-29
completed:
related: [T-003, T-300, T-304, T-316]
---

## Who it's for and the problem

Site owners who don't write code. T-304 lets an admin change the site's menu, but as JSON, where one
missing comma stops it saving. Not a priority, and not for the MVP (owner, 2026-12-30): until it's made, changing
the menu is the one part of running a site that asks for JSON, against the root README, "Who it's for".

## What it should do

- The Data page shows an entry as a form, made from its type (a JSON Schema, T-316). It isn't a menu
  editor: it knows text, groups of fields, and lists you can add to, remove from, reorder and nest.
- It handles lists one level deep (a menu's groups). Anything deeper opens as JSON, as some of VS Code's
  settings are changed only in its JSON file.
- JSON stays as another view of the same entry. What's saved doesn't change.
- A field can carry a hint: an address offers the published pages and collections to pick from, and
  still takes any address.
- Everything works without dragging (Move up, Move down, "Put under Portfolio", "Move out", as the
  themes page orders themes), so it works on a phone and by keyboard. Dragging can be added on top.
- An address naming no published page is marked.
- The same form edits a component's own settings in the editor, once a setting can be a list or a group of
  fields (T-003), from the shape read from the component's types. So it's made from a JSON Schema, and knows
  nothing of the Data page.
  Agreed with the owner, 2026-12-29.

## Questions when picked up

- JSON Forms (https://jsonforms.io, it supports Vue) or a small form of our own. People report
  problems with its lists inside lists; whether they're fixed wasn't checked. Its fields would have
  to be drawn with the platform's own components.
