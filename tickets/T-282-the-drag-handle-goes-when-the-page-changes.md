---
id: T-282
name: 'The drag handle goes when the page changes under a still mouse'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-274]
---

## What happens

In the editor, with the mouse resting on one block, a change above that block (typing, a new line, code
put in from the code view) makes its drag handle disappear until the mouse moves. When the page gets
shorter than where the block was, the selected block loses its handle too: the toolbar shows only the faint
one drawn behind it, which can't be dragged.

The editor remembers the block under the mouse by its position in the page (`hoverNodePos`,
`client/src/stores/dragHandleStore.ts`) and doesn't move that position when the page changes.

## What should happen

The handle stays with the block under the mouse. If that block is gone, the handle is the selected
block's. The editor's warnings already move their positions with each change
(`client/src/editor/extensions/pageWarnings.ts`), as ProseMirror means positions to be kept.

## How to see it

In any browser, with a few paragraphs: click in the first, rest the mouse on the third until its handle
shows, then type. Seen in Chrome and WebKit (2026-12-27). On a slow machine it fails the check "ids the
author gives are kept, even two the same" (`client/e2e/editor.spec.ts`).
