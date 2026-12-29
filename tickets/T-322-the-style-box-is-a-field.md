---
id: T-322
name: 'The Style box is a field'
epic: Editor
type: chore
state: done
priority:
created: 2026-12-29
completed: 2026-12-29
related: [T-304, T-318, T-324]
---

## Who it's for and the problem

Page authors, and theme authors, who style fields once. A code box is a field for code: `sf-field
sf-code-block` on the part typed in (T-304, owner, 2026-12-29). The Style box wore `sf-content-frame`
round an editor of another library, with colours of its own, so a theme that restyles fields left it
behind.

## What it does

- The Style box is the same code box as the Data page's. CodeMirror is gone, and with it the
  highlighting of matching brackets.
- `sf-content-frame` stays in the spec for what it means (owner, 2026-12-29): a box round something with
  parts of its own, such as an editor with a toolbar or an embedded page. Root draws it with a field's
  corners and a field's clean line for a problem, which it didn't.
