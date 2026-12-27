---
id: T-020
name: 'A drag across a component block'
epic: Component blocks
type: bug
state: done
priority:
created: 2026-10-18
completed: 2026-12-27
related: [T-271]
---

**A drag across a component block.** The rule, agreed: a drag in from outside
takes the block whole. Not yet in Chrome: a drag from the text above the interactive block to
the text below ends as a cursor where it stops (across a Card it takes the Card); WebKit takes
the block. A check marked expected to fail in Chrome guards it (`componentBlock.spec.ts`).

Done by ProseMirror 1.43, which follows the mouse itself: Chrome takes the block whole too, and the check
expects it in both.
