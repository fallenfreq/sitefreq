---
id: T-322
name: 'The Style box is a field'
epic: Editor
type: chore
state: unstarted
priority:
created: 2026-12-29
completed:
related: [T-304, T-318]
---

## Who it's for and the problem

Page authors, and theme authors, who style fields once. A code box is a field for code: `sf-field
sf-code-block` on one box (T-304, owner, 2026-12-29). The Style box still wears `sf-content-frame`, so
its corners are tighter than a field's, its edge changes colour while you type, and an error's line
would show its edge between the dashes. A theme that restyles fields leaves it behind, as Dark does.

## What it should do

- The Style box wears `sf-field sf-code-block`, with one padding: the box's, not the editor's inside.
- Nothing else in the app then wears `sf-content-frame`: remove it from the spec if nobody needs it,
  its rules in Root and in high contrast too.
