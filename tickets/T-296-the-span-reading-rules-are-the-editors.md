---
id: T-296
name: "The span reading rules are the editor's"
epic: 'Split: the design system on its own'
type: chore
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-164, T-295]
---

## Who it's for and the problem

Anyone adopting the spec on another platform (T-164). The spec's page format
(docs/design-system/essentials/page-format.md, "Text styles") holds rules that are how our editor
reads a span back, not what a page means. In HTML a span is a span, and CSS passes nested text
styles down; the split into formatting and an [inline node](../docs/glossary.md#inline-node) is
TipTap's, which keeps text styles as formatting it can split and join and any other span whole. The
section says so itself: no marker because "it would be on the page only for the editor", Enter
inside an inline node, the Attributes panel, nested text styles "aren't read as one" (a browser
reads them as one), text styles outside bold as "the order the editor writes them". Found while
splitting the spec package (T-295, owner, 2026-12-27).

## What it should do

- The spec keeps what a page means: text styles are written as their classes, or as the properties
  they set in inline style, on a span or a block, and a class on a block styles the text inside it.
- The rest moves to the editor's doc (docs/editor.md): formatting or inline node, what counts as a
  text style for that, nested text styles, a text style on other formatting, and their limits.
- "Inline node" becomes one of the editor's glossary words (`shared/glossary.ts`, kind `editor`).
- Check each validator rule and doc that cites the section still cites a home that holds it.
