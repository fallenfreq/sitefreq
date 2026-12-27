---
id: T-255
name: 'Icons in pages are read aloud by name'
epic: Editor
type: bug
state: done
priority:
created: 2026-12-26
completed: 2026-12-27
related: [T-036, T-098, T-240, T-271]
---

## What happens

T-240 hides the app's own icons from screen readers. An icon an author puts in a page isn't: it is a
span with the icon font's class holding the icon's name (`<span class="material-symbols-rounded
sf-icon">home</span>`), and that name is text a screen reader reads out: "Select any image or block and use
the aspect_ratio toolbar". The author can't fix it: a span in a page keeps only its `id`, `class` and
`style`, so an `aria-hidden` or `aria-label` typed in the code view is refused.

## What should happen

Agreed 2026-12-26 and 27 (docs/design-system/essentials/page-format.md, "Icons"):

- An icon isn't read out, unless the author gives it a name (`aria-label`), which is read in its place.
- The page draws what does it (`aria-hidden`, `role="img"`), so it isn't written. `aria-hidden` stays
  refused in the code view, saying it isn't needed, and so does `aria-label` on anything but an icon.
- An icon is a kind of its own in the editor, one thing with nothing inside it, not a span holding a word.
  The toolbar's Link put a link inside a span, where hiding the icon hid the link too; now a link or
  formatting goes round it, and the cursor can't go in (T-036). A page saved with icons before this keeps
  them as spans, read aloud, until it's read from its HTML again; none that matters is stored (owner).
- A rule, `require-icon-name`, flags an icon with no name in a link, button, heading, list item or
  table cell with nothing else to read. An icon in the middle of a sentence isn't flagged: whether the
  words around it say the same, only its author can tell.

## How to see it

Open `/demo/editor` with a screen reader on (VoiceOver: Cmd+F5) and read on to "Select any image or block", or
look at that line in Chrome's Accessibility panel.
