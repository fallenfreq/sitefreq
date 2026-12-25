---
id: T-234
name: 'A page renamed in the editor now and then keeps its old name'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-25
completed:
related: [T-228]
---

## What happens

Now and then, in WebKit, a new name typed in the editor's name box and entered isn't taken: the box
goes back to the stored name. Seen only by a browser check so far, never by hand.

## What should happen

The name typed is kept. To find out first: whether a person can lose a name this way (a page
still loading, say, or the box losing focus as it's typed in), or only the check types faster than a
person could.

## How to see it

From `client/`, `playwright test app.spec.ts --repeat-each 40 -g "a name the server refuses in the editor"`
in WebKit: 1 of 40 failed on `main` (cfb1c25c, 2026-12-25), at the first `toHaveValue('First')`.
"Undo goes back no further than a stored page" failed once in a full run the same day, its letter
typed before the paragraph instead of after, and not in 55 runs since; it may share a cause.
