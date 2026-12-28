---
id: T-307
name: A theme's warnings sit in a warning box on the Themes page
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-232]
---

## Who it's for and the problem

An admin who opens the site gets a notice that the site's themes have warnings, with "See them",
which leads to the Themes page. There, a theme with warnings shows "N warnings" as a disclosure
(`<details>` with the warning meaning), which the root theme draws like the editor's collapsible
blocks: a dashed line, not something that reads as a warning. The owner noticed it on live
(2026-12-28).

## What it should do

The owner's idea: the warnings sit in a box that says warning, or error where they are errors,
with the disclosure inside it that opens the list.

Questions when picked up:

- Whether the design system already says this (a contained disclosure with the warning meaning),
  so the theme draws the box from classes that exist, or it needs a new name, which goes to the
  owner first.
- Whether a theme's warnings can be errors, so the box needs both meanings.
