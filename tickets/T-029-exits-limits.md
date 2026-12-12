---
id: T-029
name: "Exit's limits"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-11-21
completed:
related: []
---

**Exit's limits.** It opens the entry before the editor's in the tab's history, so after an
in-page jump (`#…`) it goes back to the editor itself, and arriving through sign-in (a new
history) it goes home. Exit to a page's Preview shows its last copy until it's read again. A
direct load of `/demo/editor` shows the site's header until the editor's code arrives: the
router reads no meta through a redirect (accepted).
