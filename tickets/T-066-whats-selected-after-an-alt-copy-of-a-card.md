---
id: T-066
name: "What's selected after an Alt-copy of a Card or a to-do item"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-21
completed:
related: []
---

**What's selected after an Alt-copy of a Card or a to-do item.** The selection across the copy
(`dropBlocks`, `client/src/editor/blockDrop/`) becomes a cursor in the next block when the copy's id is taken
off (`allowAttributesExtension.ts`), so the toolbar follows that block.
