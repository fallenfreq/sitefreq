---
id: T-321
name: 'What scrolls on a page or in a field fades at the side with more'
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-29
completed:
related: [T-304, T-318]
---

## Who it's for and the problem

People reading a page, and whoever types in a field. The theme fades a scroll area at a side with more
past it, where the app marks it (`sf-is-overflow-*`): the admin lists, the popovers and the toolbars.
Nothing marks a scroll area on a page (a Stack that scrolls, a code block), nor a field (a text area, a
code box): what's cut off, and the scrollbar, are the only signs.

## What it should do

- What scrolls on a page, and the words in a field, fade as the app's own scroll areas do, drawn by the
  theme, with no wrapper added.

- They can be scrolled with the keyboard alone in every browser. Chrome makes what scrolls a stop for the
  Tab key itself; Safari, as far as we know, doesn't, so there a long line of code on a page can't be read
  to its end without a mouse or a touch.

## What was tried for code (T-304, 2026-12-29)

- Marks on the code itself. It's content, typed in, copied and pasted, so the editor, the paste notice
  and the cursor each had to allow for them, and a published page needed a component. Taken out.
- A box round it. The fade covers all of the box it's on, its edge and its error line too, so the scroll
  area has to be a second box inside; there, it covers part of the error line.
- CSS alone can tell how far something is scrolled (a scroll timeline, `animation-timeline: scroll()`):
  it works in Chrome and in WebKit 26 with nothing put on the content. It was only for code and not the
  theme's, so it went too, but it could be how the theme's own fade is told, for everything at once.
