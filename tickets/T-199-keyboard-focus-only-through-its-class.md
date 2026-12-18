---
id: T-199
name: 'Keyboard focus without a state class'
epic: 'Theme and classes'
type: chore
state: done
priority:
created: 2026-12-18
completed: 2026-12-18
related: [T-180, T-185, T-190, T-198]
---

**Decided (2026-12-18).** `sf-on-focus` leaves the vocabulary. A theme shows keyboard focus with
a rule that applies while the element has keyboard focus (the theme file's `keyboardFocus`), on any
rule, and that rule goes in the `sf-state` layer whatever its classes. Authors never write anything
for focus. This replaces T-185 F4's focus part (focus through `sf-on-focus`, the flag only for
rules that redraw the focus outline).

**Why.**

- `:focus-visible` only ever matches elements that can take focus, so a class adds nothing the
  browser doesn't already say. Hover needs its class, as `:hover` matches any element under the
  pointer.
- A theme chooses how focus looks, so only the theme knows where it must redraw it (our root theme:
  round the lines it draws as an outline). A class would make authors guess that for every theme,
  and a missed class hides focus.
- The class's only other effect was its layer: a focus look sat in `sf-state` and won over facts
  and hover (a contained field's tint while typing). Putting every keyboard-focus rule in
  `sf-state` keeps that.

`sf-on-disabled` stays: it and `sf-is-disabled` tell a control the browser disabled from one out of
action here.

**Tried on a scratch copy (2026-12-18).** The three field rules with the flag in place of the class,
and keyboard-focus rules in `sf-state`: the API tests pass (Root reads back as its file), and the
stylesheet writes the same declarations in the same layer. The error and warning rings move up from
`sf-context` to `sf-state`; the rules that reorder there write identical declarations.

**The work.**

- The layer: a keyboard-focus rule goes in `sf-state` (the stylesheet's layer choice; the spec's
  layer rule, docs/design-system/components/cascade-layers.md).
- Root's three `sf-on-focus` rules (quiet `input` and `textarea` fields' text, a contained field's
  tint) take the flag instead.
- The class comes out of the vocabulary and off every element wearing it: components, seeds,
  previews, the focus check.
- Spec: docs/design-system/essentials/context-and-states.md (the state classes, "Which states an
  element shows") and docs/design-system/themes/README.md ("What a rule styles") say a rule names
  keyboard focus directly. Root-theme docs: parts.md's contained field.
- Check in Chrome that focus shows as before on fields, swatches and the lined elements, high
  contrast included (docs/design-system/themes/README.md, "High contrast").

No table change: `theme_rules` keeps its focus column.

**Done (2026-12-18).** Root is 2.131.0. New: an error or warning's focus ring now shows over a
shadow utility or a floating box's shadow, as targeted's already did (it was an accepted limit).
Checked by the focus and high-contrast checks; the top bar's field and a hovered swatch weren't
looked at by eye. The contrast check "lines, focus edges and text" times out the same way without
this change, on battery.
