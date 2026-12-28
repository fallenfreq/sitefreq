---
id: T-270
name: 'A page copied whole loses its pictures in Chrome'
epic: Editor
type: bug
state: done
priority:
created: 2026-12-27
completed: 2026-12-28
related: [T-255, T-278]
---

## What happens

When the browser makes the copy itself, as when everything on a published page is selected, Chrome
leaves the pictures out: ProseMirror marks each `draggable="true"`, and Chrome doesn't copy what's
marked so. Pasted into the editor, the words come and the pictures don't, with nothing said. Seen in
Chrome with a page's HTML copied from a box outside the editor (2026-12-27); a copy made inside the
page is ProseMirror's own, and has them.

Such a copy also brings the page's own `sf` on bold and other formatting, so its paste says "This
paste lost the class sf on <strong>", which the author never wrote.

## What should happen

The pictures come too, and the notice names only what the author would miss. Icons had the same and
aren't marked draggable any more (`client/src/editor/extensions/iconExtension.ts`); one selected still
drags. Whether a picture drags as well without the mark is to be tried first.

## How to see it

Open a published page with a picture in Chrome, select all, copy, and paste into the editor.

Closed as it is (owner, 2026-12-28): pages aren't copied from a published page into the editor, so copying from one is
left to the browser (T-278).
