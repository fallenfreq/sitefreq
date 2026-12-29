---
id: T-318
name: "Code checked as it's typed"
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-29
completed:
related: [T-304, T-315]
---

## Who it's for and the problem

Whoever writes code in the app: JSON on the Data page (T-304), a page's HTML in the code view, CSS in
the Style box. JSON and HTML are coloured, but a mistake is told only on Save or on leaving the code
view, one at a time and in words below the box, not marked where it is (owner, 2026-12-29).

## What it should do

- A mistake is marked in the code as it's typed, with what's wrong on it, in every code box: JSON first,
  then HTML and CSS.
- JSON is also checked against what its entry takes, so `titel` is marked where it's written.
- A name written twice in one JSON object is marked: today the last one counts and the first goes
  without a word.

## Questions when picked up

- A code editor that does this already, rather than checks of our own. CodeMirror is in the app for the
  Style box, and has checking (`@codemirror/lint`) and languages of its own; the code view and the Data
  page use TipTap's code block, which only colours. One code box for all of them would be CodeMirror's.
- Whether the Data page's own reader of JSON (`client/src/siteData/readJson.ts`) then goes.
