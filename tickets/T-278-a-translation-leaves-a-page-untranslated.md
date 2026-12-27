---
id: T-278
name: "A browser's translation leaves a page's content untranslated"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-277, T-255]
---

## What happens

A published page is drawn by a ProseMirror view that can't be edited, and ProseMirror marks all it
draws `translate="no"`. So a visitor who has their browser translate a page gets the header and
footer translated and the page itself left as it was: tried on live in Chrome, English to French
(2026-12-27).

## What should happen

A published page's content can be translated. Not yet decided how, as making the view translatable
isn't enough:

- **What's known:** `translate: 'yes'` in the view's `editorProps.attributes`
  (`client/src/components/PageContent.vue`) wins over ProseMirror's own (prosemirror-view 1.45.0,
  `computeDocDeco`), and a view that can't be edited doesn't read the translated text back into its
  page (`DOMObserver.flush`).
- **Selecting and copying break**, found by faking Chrome's translation (its text wrapped in `<font>`)
  on the dev server: a drag across two paragraphs selected the whole first one, and a copy gave the
  second, untranslated. ProseMirror still reads and writes back the selection of a view that can't
  be edited, and maps a place inside the translation's wrappers to the edge of what it drew; a copy
  inside the page is ProseMirror's (T-255: it copies the page as written, an icon by its name).
- **Then marked `translate="no"`:** an icon in a page (drawn with it, as its `aria-hidden` is, not
  saved), inline code and a code block. The validator's reading of a page (`readPage.test.mjs`)
  would see the drawn attribute; a paste holding `translate="no"` should be told it's drawn already,
  as `aria-hidden` on an icon is (`cantKeep.ts`).
- **The known limit** of any framework under a translation: a site's component with words of its
  own, redrawn in place for another page in the same sheet, may keep the old page's translated words.
- In the editor the page keeps ProseMirror's `translate="no"`: a translation there would be saved.

The question to settle first: whether a published page should be a ProseMirror view at all, or
HTML drawn from the page once (what the selection and copy faults come from).

## How to see it

Open a published page in Chrome and translate it to another language (the address bar's translate
button, or the ⋮ menu's Translate): the page's own words stay as they were.
