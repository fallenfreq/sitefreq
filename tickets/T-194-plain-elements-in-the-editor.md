---
id: T-194
name: 'Plain elements in the editor'
epic: 'Ideas, not decided'
type: feature
state: unstarted
priority:
created: 2026-12-17
completed:
related: [T-006, T-083, T-193]
---

**Who it's for and the problem.** Every block in the editor wears `sf`, drawn, so it has the
theme's look (T-083). A layout that wants a bare element, such as a list of links laid out as a
row, can't be built from blocks: it's built as a component, as the nav bar is. Whether the editor
should offer plain elements at all, or leave them to component designers, isn't decided (owner,
2026-12-17); T-083 left the plain list out for the MVP.

**What it should do, if the editor offers them.** The plain list, as designed and reviewed in
T-083 (its plan reviews, ~/cfp-stack-parked/t083-review/):

- Two blocks of its own: a plain list (`ul`, or `ol` set in the Attributes panel, bulleted to
  start) and a plain list item holding any blocks, both keeping class, style and id. The saved
  page marks it, `data-type="plainList"`, read before a list's markup, so a bare list pasted or
  typed in the code view stays a list.
- No list type: the list buttons, Change Type and the list keys never touch it. As plain as
  possible: only the reset, with no item or flow spacing inside it.
- Nothing special: one slash-menu entry, which turns the line into its first item with TipTap's
  `wrapIn`; Wrap in uses the same command; the plus makes one by `createAndFill`.
- A copy of its items keeps its `<ul data-type="plainList">` round them, so it pastes as a plain
  list (the copy code drops the blocks round a copy but a list's).
- `prefer-theme-look` (T-006) then has something to flag in the editor, which a site setting turns
  off (T-193).
