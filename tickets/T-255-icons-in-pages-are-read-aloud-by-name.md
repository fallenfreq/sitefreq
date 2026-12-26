---
id: T-255
name: 'Icons in pages are read aloud by name'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-26
completed:
related: [T-036, T-098, T-240]
---

## What happens

T-240 hides the app's own icons from screen readers. An icon an author puts in a page isn't: it is a
span with the icon font's class holding the icon's name (`<span class="material-symbols-rounded
sf-icon">home</span>`), and that name is text a screen reader reads out: "Select any image or block and use
the aspect_ratio toolbar". The author can't fix it: a span in a page keeps only its `id`, `class` and
`style`, so an `aria-hidden` or `aria-label` typed in the code view is refused.

## What should happen

An icon beside words that say the same is hidden from screen readers. One that says something on its
own ("use the (icon) toolbar") can be given a name. To settle first: how an author says which it is, and what an
icon with neither does. The app doesn't change an author's page by itself, so pages already written
need a warning or the author's own edit.

## How to see it

Open `/demo/editor` with a screen reader on (VoiceOver: Cmd+F5) and read on to "Select any image or block", or
look at that line in Chrome's Accessibility panel.
