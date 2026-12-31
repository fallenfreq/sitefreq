---
id: T-340
name: 'The code view on a phone, and formatting its code'
epic: Editor
type: feature
state: done
priority:
created: 2026-12-31
completed: 2026-12-31
related: [T-333]
---

## Who it's for and the problem

Whoever edits a page as code (owner, 2026-12-31).

- Code typed or pasted in the code view stayed as untidy as it was: a page's code block has "Format Code" in its toolbar,
  which the code view hides, and the code was tidied only as the view opened.
- On a phone the code view's margins and padding took about a third of the screen's width.

## What it does

- **"Format code"** is in the editor's "⋮" menu in the code view, above "Wrap long lines". The cursor stays where it was in
  the code, and one Undo takes it back. Code that can't be formatted is left as it is, and the reason is said.
- **On a small screen** (the site's `sm` width or less) the code view reaches the screen's edges, as a full-width code
  block on a page does, with less room round its code. Wider, it's as it was.

## Limits

- Formatting very large, untidy code can hold the page for a moment: under a second for a page like the demo's, 3 s for 80 KB,
  and 20 s at the worst seen (80 KB with no indents and blank lines), as Prettier works out where the cursor goes.
- Typed within half a second of formatting, words are undone with it.
- The other code boxes have no "Format code".
- The room round the code is a size picked for the screen (`CodeView.vue`): no class changes size with the screen.
- The node path is hidden in the code view, as it follows the page's cursor; it could follow the code's one day.
