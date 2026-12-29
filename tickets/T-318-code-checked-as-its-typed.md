---
id: T-318
name: "Code checked as it's typed"
epic: Editor
type: feature
state: done
priority:
created: 2026-12-29
completed: 2026-12-29
related: [T-304, T-315, T-322, T-323]
---

## Who it's for and the problem

Whoever writes code in the app: JSON on the Data page (T-304), a page's HTML in the code view, CSS in
the Style box. A mistake was told only on Save or on leaving the code view, one at a time and in words,
not marked where it is (owner, 2026-12-29).

## What it does

- A mistake is marked half a second after typing stops, by a red wavy line under it, with what's wrong
  on hover: in the Data page's JSON (its form, and what an entry takes), the code view's HTML (what the
  page can't keep) and the Style box's CSS (what the browser drops).
- A name written twice in one JSON object is refused: the last one counted and the first went without a
  word.

## How

- One code box for all three, the page's own code block in an editor of its own (`CodeBox.vue`), so the
  marks are ProseMirror's (`codeProblems.ts`) and each place gives only what's wrong and where. A code
  editor library was looked at and left out: CodeMirror draws only the lines on the screen, so the
  browser's own Find would miss the rest of a page's code.

## Limits

- On a phone there's no hover: the words come on Save on the Data page, on leaving the code view, and
  under the Style box.
- A value a setting can't take (a Columns block's columns: 5) stops the reading of a page's code, so it's
  the only one marked until it's put right.
