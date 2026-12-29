---
id: T-323
name: 'A theme names its code colours'
epic: Themes
type: feature
state: unstarted
priority:
created: 2026-12-29
completed:
related: [T-304, T-318, T-322]
---

## Who it's for and the problem

Theme authors. Code's colours and background are highlight.js's Rosé Pine, one file for light and one
for dark, picked in the app (`client/src/composables/editor/syntaxHighlighting.ts`). No theme can
change them: the file is outside the cascade layers, so it beats every theme. The Style box has other
colours again, CodeMirror's.

## What it should do

- A theme names a colour scheme for its code by its file's name, and one that names none has today's.
  Docusaurus and VitePress do it so: a site picks a scheme by name for light and for dark.
- Each part keeps its own job: highlight.js splits the code into its kinds of word, the scheme's file
  colours them, `sf-code-block` or `<pre>` says a box holds code, and one place in the app joins them
  (it puts `hljs` on that box, as an icon's component puts the icon font's class beside `sf-icon`).
- The file goes in a cascade layer below the themes', so a theme can still set the background.

## Questions when picked up

- Whether the name is the platform's setting on a theme or the spec's. The owner doesn't think the
  spec's yet (2026-12-29).
- Which files to offer. Of highlight.js's 176 base16 files, 155 differ only in their colours, about 16
  each, so a theme could later give those 16 itself: no long list of rules.
- Whether a scheme reads well enough on its background (contrast).
