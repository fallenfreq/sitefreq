---
id: T-031
name: "The crumb worked on can stop under the path's fade"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-11-21
completed:
related: []
---

**The crumb worked on can stop under the path's fade.** The row scrolls it just into view, at
its edge, where `sf-is-overflow-*` fades the first 60px. Room as wide as the fade
(`scroll-padding`) needs the fade's width as a theme value; toolbar rows share it (left for
now).
