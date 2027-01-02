---
id: T-060
name: "Paste and blocks that don't fit"
epic: Editor
type: bug
state: done
priority:
created: 2026-10-21
completed: 2027-01-02
related: [T-049]
---

**Paste and blocks that don't fit.** Paste fits what's pasted its own way, not checked against
the drop's cases (`multiSelect.ts`, `whereBlocksGo`): a list item into an item's text, a
heading at an item's start. Outside a list, a list item selected whole gets a new list around
it, of the first kind that can hold it, so a numbered item becomes a bullet (ProseMirror's own
fitting).

**Done.** The first two were fixed by the rules agreed on 2026-10-31, and the third on 2027-01-02: an
item copied, moved or dragged whole keeps its list's kind. Where paste goes is now all in T-049, with its rules.
