---
id: T-135
name: 'Layout blocks without a stepped-aside box'
epic: Ideas, not decided
type: idea
state: unstarted
priority:
created: 2026-10-18
completed:
related: []
---

**Layout blocks without a stepped-aside box** (deferred). A layout block's content
box steps aside (`display: contents`) so its blocks are the layout's items. Putting the layout
class on the content box itself would need each layout component to render TipTap's content
element as its root. Layout blocks stay Vue node views: as plain one-box nodes there would be
two kinds of block, and clicking beside a block's content would no longer select it.
