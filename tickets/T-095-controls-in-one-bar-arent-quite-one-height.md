---
id: T-095
name: "Controls in one bar aren't quite one height"
epic: Theme and classes
type: bug
state: unstarted
priority:
created: 2026-11-21
completed:
related: []
---

**Controls in one bar aren't quite one height.** A control's height is what it holds plus its
size's padding, so words are one line (`sf-single-line`) and icons 1em. Left in the editor's
page row (measured): the page's name is 38px to the buttons' 34, as a browser keeps a
text field's line at the font's own height (about 20px) whatever `line-height` says; the theme
could give fields less padding at each size. Every `SfButton` could wear `sf-single-line`, as
its words never wrap, but for the block picker's and the Attributes panel's rows, which wrap.
