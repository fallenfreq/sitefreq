---
id: T-338
name: "In Firefox the left arrow key sticks at a code line's start"
epic: Editor
type: bug
state: done
priority:
created: 2026-12-30
completed: 2027-01-01
related: [T-321, T-333, T-343]
---

## What happens

In a code box in Firefox (162), on the Data page and in the code view, the left arrow key stops at a numbered line's start
and doesn't go on to the end of the line above, every time. Chrome and Safari go on.

## To find out first

- Whether it does without the line numbers: each is drawn before its line's first character (`CodeBox.vue`,
  `lineNumbers.ts`), and Chrome's cursor stuck there when a number was an element of its own.
- No check can catch it yet: they run in Chrome and WebKit only.

## Found

- It's the numbers: drawn inside the line, before its first character, they stop Firefox's cursor
  there; with none, or with them beside the code, it goes on.
- So a number is drawn beside its line, not in it, as part of the code block, where the browser's
  cursor never meets it. Firefox's left and right arrows, Backspace and Enter at a line's start, and
  a press on a number then work as with no numbers.
- A line with an emoji, or letters from another font, kept its row's height: no number moved.
- The numbers and the code are two cells side by side (the new marker `sf-cell`, drawn as a table's
  cell), in a scroll area inside the code block, which wears `sf-flush`: the room round each is the
  theme's and follows the box's size, with no room of the component's own. A press on a number puts
  the cursor at its line's start (Chrome put it at the code's start).

## Done (2027-01-01)

Landed as b36bf1dd, released in Sitefreq 0.9.0 (9c28add9) with T-343, and live on Somefreq (Root
2.135.10 published on the themes page). The release's browser checks, the first run for it, found
two faults, fixed before it went out: typing over all of a code box's code lost it (the reset's
`pre > code` block rule no longer reached the code in its cell), and a check's wheel past a box's
start took Chrome back a page on Linux.
