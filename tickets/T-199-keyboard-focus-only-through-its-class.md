---
id: T-199
name: 'Keyboard focus only through its state class'
epic: 'Theme and classes'
type: idea
state: unstarted
priority:
created: 2026-12-18
completed:
related: [T-180, T-185, T-190]
---

**The problem.** A theme shows every state through its state class (`.sf-on-hover:hover`), but a
theme file's rule can also say `keyboardFocus`, which names the browser's keyboard focus itself
(`:focus-visible`) on an element that doesn't wear `sf-on-focus`. The spec allows that one
exception (docs/design-system/themes/README.md, "What a rule styles"). Our root theme uses it in
four rules: the lines it draws for `sf-on-targeted`, `sf-is-error`, `sf-is-warning`, and a hovered
`sf-swatch`, each changed while the element has keyboard focus.

The owner's concern: theme and component authors meet only through the vocabulary. A theme that
changes an element's look on keyboard focus without `sf-on-focus` depends on how our root theme
draws focus (it may not be an outline at all), and a component author has no way to know which
elements need `sf-on-focus` other than by reading our theme.

**A possible fix.**

- The four root-theme rules use `sf-on-focus` like any other state.
- Elements that can be in those states and take focus wear `sf-on-focus`. The error field already
  does. The colour picker's swatch buttons (`ColorPicker.vue`) don't yet.
- The exception comes out of the spec, and `keyboardFocus` comes out of the theme file, its
  schema, the shape key and the `theme_rules` table, and out of docs/themes.md, "The shapes a rule
  takes".

Check that focus still shows on each of the four in Chrome, high contrast included
(docs/design-system/themes/README.md, "High contrast").

**When.** Dropping the table's column is cheapest before T-190's migration is applied on live.
After that, it needs a migration of its own.
