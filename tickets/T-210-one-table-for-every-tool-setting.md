---
id: T-210
name: One table for every setting the editor's tools set
epic: Small clean-ups
type: chore
state: unstarted
priority:
created: 2026-12-21
completed:
related: [T-206, T-209]
---

What the editor's tools offer is decided in one place, the token store's `choices` (T-206): which
values, a deprecated one shown only where it's worn, and their order (T-209). What a block or text
already wears isn't: each tool works it out itself.

- The text styles (font, size, line height, letter spacing, text colour) have a table in the design
  system, `LOOKS` in `textLooks.ts`: each setting's class prefix and steps, read by one reader
  (`looksIn`) for blocks, and by the same setting names from text's text style mark.
- Background colour and alpha (`readThemeColor`), corners (`getClassToken`), shadow (`readShape`,
  local to its tool) and the Attributes panel's padding and gap rows (`getClassToken`) each read
  their own.

So each tool hands the store the value it wears in its own form, and a check has to cover each tool
to catch a slip.

The Attributes panel has the same split inside it: a component's own settings (Columns' `columns`,
`align`; `ToolbarAttributeEditor.vue`'s `attrRows`, from the editor's attributes) and its class
rows (radius, padding, gap, collapse; `classTokenRows`, from `nodeClassTokens.ts`) are two
mechanisms with their own rules. They behaved differently when a row was added: a setting started
at its default writing nothing, while a class row wrote its first choice, which after T-209 was
`none` and took a Card's padding away (review 8, item 2; fixed 2026-12-21: both now write nothing
until a pick). In the one table, a panel row would be one more way to lay a setting's choices out.

Starting over, it would be one table in the design system for every setting a tool sets: its class
prefix and the token range its steps come from (text styles' `LOOKS`, widened to background,
corners, shadow, padding and gap). On it: one reader of what a block or text wears, for every
setting; `choices` taking a setting rather than a range and a worn value; the tools only laying
choices out (chips, swatches, a slider). The table-driven check of deprecated values
(`client/e2e/deprecatedTokens.spec.ts`) could then run through the table itself, so a new tool is
covered without a new case; it tests what a person sees, so it should pass unchanged across this.

The table's names are new design system exports: they go to the owner first.
