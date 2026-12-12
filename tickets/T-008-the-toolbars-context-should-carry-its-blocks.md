---
id: T-008
name: "The toolbar's context should carry its block's place"
epic: Bigger work
type: chore
state: unstarted
priority:
created: 2026-10-04
completed:
related: []
---

**The toolbar's context should carry its block's place** (not designed). `ToolbarItemContext`
holds the block and its depth, but not its position or parent, so the block tools find them
again with `resolveActivePos` (14 calls in `defaultItemsBlock.ts` and `defaultItemsShared.ts`).
For an image or another leaf block that lookup lands one level short, and a Proxy fakes the
answer. Carrying the place once would remove the Proxy. It touches every block tool, so it
needs its own sign-off and checks.

- It would also let the toolbar follow a block's own control: while a control inside a block
  has focus, the toolbar could show that block without the cursor moving. The toolbar follows
  only the cursor. Selecting the block while its control has focus doesn't do: typing after
  Shift+Tab back to the page replaces the block. Worth designing with the component store,
  when blocks with controls of their own are common.
