---
id: T-021
name: "A component block's own parts: known issues"
epic: Component blocks
type: bug
state: unstarted
priority:
created: 2026-10-18
completed:
related: []
---

**A component block's own parts: known issues.**

- With an outer block selected, a click on an inner block's heading keeps the outer one
  (`props.selected` is true for blocks inside a selected block).
- With a block selected through its own text, focus is on its box: the drag handle stops
  following the pointer, and arrows, Enter and Backspace do nothing (Cmd+Z works). In
  Playwright's WebKit, Backspace goes back a page (real Safari doesn't, as far as known).
- After a click on the block's own text, Select All highlights the whole app page and copy
  takes its text.
- In Chrome, a drag from the block's own text into its slot or past the block ends with
  nothing highlighted; in WebKit such a drag can highlight from the top of the page.
- In Chrome, keys pressed within the frame of a click reach the editor before it reads the
  click, in any text: on the demo, which opens with its hero image selected, they replace the
  image. No person types that fast.
- Arrowing up from the start of a slot inside a stack inside the block lands in the next
  block's slot.
- Slots keep the editability they were drawn with when an open editor is switched to
  read-only. Published pages are read-only from the start, and the app never switches an open
  editor.
- Atom components can't be selected by clicking.
