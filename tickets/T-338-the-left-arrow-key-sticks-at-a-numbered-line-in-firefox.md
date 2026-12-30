---
id: T-338
name: "In Firefox the left arrow key sticks at a code line's start"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-30
completed:
related: [T-333, T-321]
---

## What happens

In a code box in Firefox (162), on the Data page and in the code view, the left arrow key stops at a numbered line's start
and doesn't go on to the end of the line above, every time. Chrome and Safari go on.

## To find out first

- Whether it does without the line numbers: each is drawn before its line's first character (`CodeBox.vue`,
  `lineNumbers.ts`), and Chrome's cursor stuck there when a number was an element of its own.
- No check can catch it yet: they run in Chrome and WebKit only.
