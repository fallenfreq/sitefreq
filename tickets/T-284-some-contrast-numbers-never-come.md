---
id: T-284
name: 'Some contrast numbers never come on the theme states page'
epic: 'Theme and classes'
type: bug
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-274]
---

## What happens

On the theme states page (/admin/themes/states), a cell gets its contrast number only once all of it is in
view in its grid (`cellsInView`, `client/src/views/admin/themes/ThemeStatesView.vue`). Two kinds of cell
never are, and say "Not checked yet" for good:

- **One wider than the room beside the row's heading**, as with a theme of wide text or a narrow window.
- **One in the last column, now and then**, for a fraction of a pixel: the grid's inside width is
  measured in whole pixels and the cell's isn't.

## What should happen

Every cell can get its number. A cell needs only its text in view, or as much of the cell as fits; and
part of a pixel doesn't count against it. To find out first: what axe can measure of a cell partly out
of view, which is why the whole cell is asked for.

## How to see it

Make the page's text wide, such as with Verdana, and scroll a grid to its last column: "A call to action"
under Keyboard focus says "Not checked yet". Seen in Chrome and WebKit (2026-12-27).
