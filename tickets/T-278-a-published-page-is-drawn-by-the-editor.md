---
id: T-278
name: 'A published page is drawn by the editor'
epic: Editor
type: bug
state: done
priority:
created: 2026-12-27
completed: 2026-12-27
related: [T-277, T-279, T-255]
---

## What happens

A published page (the home page, a page's own address, a page in a collection's sheet) is drawn by
a TipTap editor that can't be edited, chosen for simplicity. A page that only shows content gets
nothing from an editor, and the editor gets in the way:

- **A browser can't translate the page.** ProseMirror marks all it draws `translate="no"`. Tried on
  live in Chrome, English to French (2026-12-27): the header and footer were translated, the page
  stayed in English.
- **Marking it translatable isn't enough.** Faking Chrome's translation on the dev server (its text
  wrapped in `<font>`), a selection across two translated paragraphs was rewritten by ProseMirror
  about 300 ms later to the whole first paragraph. ProseMirror follows the selection even in a view
  that can't be edited, with no public setting to stop it.
- **The server has nothing to render** (T-279): the editor is made only once the page is in a
  browser.

ProseMirror's author advises keeping a page that only shows content out of ProseMirror: render its
HTML and show that (https://discuss.prosemirror.net/t/what-does-a-read-only-editor-even-mean/221).
TipTap's static renderer is made for drawing content with no editor.

## What should happen

A published page is drawn without the editor: a Vue component builds it from its saved content,
from the same extension list as the editor (each block's HTML and the look it draws round it), so
it looks the same as in the editor, which the page format requires. A browser can translate it,
and the selection and copying are the browser's own. Icons and code in it are marked
`translate="no"`. The editor keeps ProseMirror's `translate="no"`.

Decided (owner, 2026-12-27):

- **Copying is the browser's.** Pages aren't copied from a published page into the editor, so
  T-255's copy handler, which wrote a copy in the page's form, isn't kept.
- **A site component's words**, redrawn in place after a translation (another page opened in the
  same sheet), may keep the old page's translated words: not fixed.
- **Code colours** come from the browser, as now.
- **Nothing is redrawn for a translation's sake**: a page in a sheet isn't drawn from scratch when
  another page opens in it, so its words may keep an old translation.
- **The renderer is a module of its own**, as if others were to use it: its own files, nothing of the
  app in it, the app's specifics in one place.

Investigation, with measurements and sources: `~/cfp-stack-parked/t278-investigation.md` (local).

## How to see it

Open a published page in Chrome and translate it to another language (the address bar's translate
button, or the ⋮ menu's Translate): the page's own words stay as they were.

## Going live

An admin opens the site straight after the deploy, so the stored stylesheet is rebuilt; until then
the editor and published pages lose spacing, the text rules and the collapse container. For now,
opening the admin page after a deploy does it; later an admin's update of the platform does it in
their browser (owner, 2026-12-27).
