---
id: T-117
name: 'A chip''s "chosen" shows only in its look'
epic: Small clean-ups
type: bug
state: unstarted
priority:
created: 2026-11-14
completed:
related: [T-092, T-302]
---

A chip's "chosen" shows only in its look (`SfChip`'s `selected`): a screen reader can't hear
which size or font is chosen, nor can a check ask for it by role.

Decided (2026-12-21): "pick one" is the row's meaning, not the chip's. One editor component,
`ToolbarOptionRow`, owns a pick-one row on the browser's own radio buttons (a named group, one
Tab stop, arrow keys), each option drawn as a chip. `SfChip` stays a plain chip: `pressed` for
a toggle chip (Somefreq's tag filters), no "chosen" of its own. The first try (chip as
`role="radio"`, groups built by hand in three places, no arrow keys) is not merged.

The colour picker's rows (families with "no colour" first, then shades) are pick-one rows too
and use the same component, each option drawn as a swatch named by its colour (T-092, closed into
this one). The block type
menu keeps `current`: it's a menu of commands that closes on a pick, where radios would change
the block on every arrow key.

The group is always named for what it sets ("Corners", "Text colour"); a note about its value
("Not a theme size", "Not a theme colour", the chosen colour's name) is its description, read
after the name. The look stays: the one line shown today.

## Plan (draft, 2026-12-22)

**Where things stand.** Four editor tools draw pick-one rows as buttons, the chosen one marked
only by its look: the size tools (`ToolbarSizeChips`), the font tool's four rows (`FontPicker`),
aspect ratio and image fill (`ToolbarAspectControl`), all with `SfChip`'s `selected`; and the
colour picker's families and shades (`ColorPicker`), as swatch buttons wearing `sf-on-selected`.
Nothing else uses `selected`; Somefreq's tag filters use `pressed`. Since then (T-302, found
2026-12-29), the pictures' grid uses `selected` with `aria-pressed` on its Used/Unused filter chips,
and `aria-pressed` on its pictures, which are picked one at a time: whether those become radios too
is to settle when this is picked up.

**The row.** `ToolbarOptionRow`, in the editor's toolbar folder: a `fieldset` named by its
`legend` (the group's name), its note as the description, and one option a label wearing the
chip's classes or the swatch's (`sf-on-selected` while its radio is checked), holding a radio
input of the row's own name, hidden but focusable. The browser gives one Tab stop, arrow keys and
"2 of 5, checked". A pick keeps the editor's selection as today (`mousedown` prevented on the
label). Its props: the name, the note, the options (value, label, title, style), the value, and
whether options are drawn as chips or swatches; it emits the pick.

- Each caller moves onto it; `ToolbarSizeChips` becomes one use of it. `SfChip` loses
  `selected` (the site reference is made from its props).
- Checks by role: each row is a group of radios, the chosen one checked, arrow keys move and
  pick, Tab leaves the row; `pnpm test:ui` after.

**What changes for a person** (new behaviour):

- Arrow keys pick as they move, as radios do (accepted for these rows in the decision).
- Aspect ratio and image fill: today the chosen chip picked again takes it off. A radio can't be
  unpicked, so each row gets "none" first, as the size and font rows have.
- The colour picker's "no colour" shows chosen while no colour is set, as "none" does in a size
  row.

**Keyboard focus** (decided with the owner, 2026-12-22). A hidden radio is what takes focus, so
its focus wouldn't show, against the spec's "every element that can take focus shows it". It's
not a chip rule: it holds for any label drawn in place of its radio or checkbox. A new context
class, `sf-is-drawn-by-label` (owner-approved), on the control says its label draws it. CSS can't
tell a hidden control from a visible one, so the class is what keeps a visible checkbox in a label
from showing focus twice. The platform does the rest, generically, as Bootstrap's `btn-check` does:

- its fixed CSS hides the control from sight, still focusable and read by screen readers;
- wherever it writes keyboard focus (the default ring in the fixed CSS, a theme rule marked "with
  keyboard focus" in the stylesheet builder, the high-contrast CSS), it also matches the label of
  a focused control wearing the class, so the label shows the theme's own focus look.

Themes change nothing, Root included. The spec gains the class and one sentence in "Which states
an element shows" (context-and-states.md).

**Plan review 1** (2026-12-22, `~/cfp-stack-parked/t117-review/review-1-plan-2026-12-22.md`).
Its account of today's code holds. Taken:

- **Focus routing**: the builder can't wrap focus in `:is(:focus-visible, :has(…))` (the node
  view rewrite refuses `:has()` inside `:is()`, and it raises specificity), so each focus selector
  is written twice, whole, the second ending `:has(> :where(.sf-is-drawn-by-label):focus-visible)`,
  through one helper for the default ring, high contrast and theme rules (high contrast's
  `:not(:focus-visible)` too). The spec says the control sits directly inside its label, as CSS
  can't follow `for`.
- **A label isn't a button**: Root gives a pressable chip its edge and pointer through `button.sf`
  and `button.sf-chip`, and the fixed CSS gives a swatch its room for the ring through
  `button.sf-swatch`, so a label would lose them. For the owner: keeping the look.
- Each option has a name of its own for screen readers ("Default font", "Georgia"), apart from
  the words it shows ("×", "Aa"); the colour picker's rows are named by their callers. The new
  props go to the owner before code.
- The legend is the one visible line where no note shows; with a note, the legend is hidden and
  the note shows (checks then ask for the group's name by role, not the text shown).
- A click on a label focuses its radio in Chrome and Firefox, whatever `mousedown` does: checked in
  Chrome first, then listed as new behaviour or handled. Picks are sent on `change`.
- The class's vocabulary entry and everything made from it (class lists, the theme schema, the
  release names); a sentence in docs/design-system/themes/README.md, "What a rule styles"; label cases in the focus,
  high-contrast and state-line checks, and the colour, block-settings and deprecated-token checks
  moved to roles. Image fill's "none" isn't its existing value `none` ("Original"); each row has its
  own radio name.
