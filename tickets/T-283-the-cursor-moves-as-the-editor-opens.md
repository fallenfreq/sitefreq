---
id: T-283
name: 'The cursor is moved from someone already typing as the editor opens'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-228, T-274]
---

## What happens

As the editor opens, it puts the cursor where it was left, or at the page's start
(`client/src/editor/extensions/rememberCursor.ts`). It does so once TipTap says the editor is ready, a
moment after the page can be clicked and typed in. Someone who has clicked or typed by then has their
cursor moved, and the rest of what they type goes in elsewhere: "A paragraph. Typed." came out as
"yped.A paragraph. T".

The moment was 0.15 to 0.3 seconds on GitHub's machines (2026-12-27). It's too short to have been seen on
the owner's Mac.

## What should happen

A cursor someone has already put in the page stays where it is.

## How to see it

On GitHub's Linux machines, in WebKit, "leaving asks only about edits Save would keep" and "leaving while
a save is under way waits for it" (`client/e2e/app.spec.ts`) failed 6 times in 48. In one more failure,
another check's, it was the browser that moved the cursor to the start, after the check used
TipTap's `focus` command. That one isn't explained by this, and may be the check's own.
