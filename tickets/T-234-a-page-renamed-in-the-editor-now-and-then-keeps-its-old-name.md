---
id: T-234
name: 'A page renamed in the editor now and then keeps its old name'
epic: Editor
type: bug
state: done
priority:
created: 2026-12-25
completed: 2026-12-25
related: [T-228, T-237]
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

## What it was

The editor took the keys a frame after it opened, from whatever had them by then; what was typed went
into the page. Only a check is that fast: slowed 6 times, the name box showed for 46 ms at most before
it. It now takes them as it opens. The undo check's failure didn't come back in 100 runs before the fix
or after, so whether it shared the cause isn't known.
