---
id: T-200
name: 'A guide to theme files on Sitefreq'
epic: 'For the docs'
type: chore
state: unstarted
priority:
created: 2026-12-18
completed:
related: [T-179, T-180, T-185, T-190]
---

The docs keep three layers apart: the design system's spec (any platform, any theme), Sitefreq's
way of using it, and a theme (our root theme). Sitefreq's page for themes, docs/themes.md (kind
`app`), so far holds only the shapes a theme's rule can take. A theme author writing a theme file
has nothing else to go on but the JSON Schema's hover text.

Write the rest of that page, for theme authors, in plain words, with examples:

- the theme file itself: its fields, a main theme and one built on a parent, installing it;
- a rule: its shape, and what it sets (properties, the theme's own parts, its parent's parts, the
  spec's parts) and makes;
- parts: what one is, its type, a default or a formula, passing down, theme-wide values;
- how the stylesheet names what a theme file makes (`--sfp-<theme class>_<part>`), and why a theme's
  CSS never reads another theme's parts;
- what the install refuses (T-180), with its messages.

Then redo the glossary's "Part" (`design-system/glossary.ts`). It's still marked as our root
theme's and defined as `--sfx-*`. It should say what a part is in the spec, if anything, and in
Sitefreq, and link to the new sections. "Bridge" and "Glow" follow it.
