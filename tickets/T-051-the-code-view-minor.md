---
id: T-051
name: 'The code view, minor'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-18
completed:
related: []
---

**The code view, minor.** It sits flush under the top bar. A line break before bare text at the
top becomes a space when switching back. Keys typed on the page in the moment the code is being
written (about 0.1s) aren't in the code, and are replaced (undoably) only if the code is then
edited. With two elements the page doesn't know, the message names the last. A value a setting
can't take is named, not where it is. Tab could indent (TipTap's `enableTabIndentation`), but
then Tab wouldn't leave the code view.
