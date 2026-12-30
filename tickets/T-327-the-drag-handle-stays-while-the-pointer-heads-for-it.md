---
id: T-327
name: The drag handle stays while the pointer heads for it
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-29
completed:
related: [T-016]
---

## Who it's for and the problem

Content authors, in the editor. A block's drag handle sits outside the block, so reaching it means
leaving the block, which starts hiding it. It waits a second before fading so it can be reached, but
the wait makes it feel clunky: it lingers when you've moved on, and its timing isn't tied to what the
pointer is doing.

## What it should do

The handle stays while the pointer is moving towards it, and goes as soon as it moves elsewhere,
with no fixed wait. This is the "menu aim" pattern (a safe triangle between the pointer and the
target, as in mega menus and nested menus): look up how others do it and prefer a known way or
library before writing our own. Its fade-out once it goes, and its fade-in when it appears or comes back, are the theme's (T-016).

With a block selected, the handle doesn't go once the pointer has moved on: it moves to the toolbar,
at once since T-016 (it used to fade out first). How it should move there is decided here.
