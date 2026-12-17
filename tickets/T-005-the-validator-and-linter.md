---
id: T-005
name: 'The validator and linter'
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2026-10-18
completed:
related: [T-006, T-007, T-083]
---

**The validator and linter.** Its built rules are listed in
`docs/design-system/reference/validator-rules.md`, from their code, and planned ones go here; the
editor runs them (`docs/editor.md`, "The editor"). Planned, each citing the section with its
reason:

- `no-alpha-without-colour`: an alpha class (`sf-bg-alpha-3`) with no colour class of its pair
  on the same element (`sf-bg-*`) does nothing, a semantic class beside it included
  (colour.md, "Semantic classes").
- `no-hide-show-without-layout`: `sl-hide-below-*` or `sl-show-below-*` on an app screen with
  no layout around it: it never hides, and the rules for shown blocks can't tell, so a divide
  line after it is lost. In a page they measure the page wherever the block sits, so this is
  for screens only (responsive.md).
- `no-drawn-look` (a suggestion; its name for the owner): a class a block's own look already
  draws, typed on the block or brought by a paste (a list's `sf`, a quote's `sf-depth-1`):
  "A list's `sf` is drawn by the editor: it isn't needed." Kept, not refused, as it changes
  nothing. Not a heading's `sf-heading-*`, its own prominence (page-format.md, "Blocks"). It
  pairs with `prefer-theme-look` (T-006). A link's written `sf` is one too, which it sees only
  once the page reader gives the rules a mark's classes: today it reads a mark only for its style.
- `no-layout-on-sl-classes` (a theme's rules): a rule that sets layout on an `sl-` class.
  Themes set looks only (layout.md). Nothing holds them to it today: every theme's rules
  are scoped (`@scope`), and a scoped rule beats an unscoped one of equal specificity, so a
  theme rule setting an `sl-` class's layout would win.
- `valid-selector-shape` (a theme's rules): a selector outside a closed set of shapes, as
  selectors are free text today. The shapes that can't reach through component blocks are
  outside it (docs/design-system/themes/README.md, "Rules are written for the page's HTML").
- `no-after-particular-block` (a theme's rules): a rule that picks a block right after a
  particular one (`h2 + p`): a block hidden between them still counts, and a theme author
  can't know where pages hide blocks. "After any block" (`* + *`) counts only shown blocks
  (docs/design-system/themes/README.md, "Rules are written for the page's HTML").
- `require-container-name` (a component's styles): an `@container` query without a name
  (docs/design-system/components/README.md, "Writing a component block").
- `no-root-height` (a component's styles): a height on the component's root (`height`,
  `block-size`): it fills a row however the page builder aligns the row's blocks
  (docs/design-system/components/README.md, "Writing a component block").
- `require-cascade-layer` (a component's styles): CSS outside a cascade layer
  (docs/design-system/components/README.md, "Writing a component block").
- A component's code, each citing docs/design-system/components/README.md, "Writing a component
  block": `one-root-element`, more than one root element, or `inheritAttrs: false`, so the root
  doesn't wear the node's classes; `require-slot-in-root`, `<slot />` that isn't a direct
  child of the root; `no-editor-events-in-emits`, `click`, `pointerdown`, `mousedown`, `copy`,
  `cut` or `paste` in `emits`; `no-collapse-measuring-outside`, a collapsing layout in a
  component with no layout of the component's own around it, so it measures the page around
  the block (a component is checked inside once, when it's made or added; a page reads only
  its root).
- **A rule's "whose" as a field**: whose CSS a rule reads (a theme's rules, any CSS, a box
  that can hold blocks, a block's own style and its text's, a component's styles) is in its
  description's words. A field would let the editor's lists of which rules run where
  (`pageRules.ts`, typed by hand) be made from the rules.
- **A citation's link lands on the page's top**, not its section: bold leads get no anchor
  where the docs are read (GitHub, the IDE), so a reader of a rule hunts for its reason and
  comes back. A link to the exact section needs an anchor for each cited section.
- **`no-width-container` flags a named width container**, which
  docs/design-system/components/README.md, "Avoid containers of your own", allows when one is
  needed.
- **"Width container" is our word for CSS's container**: the docs move to CSS's terms page by
  page (the theme docs plan, "Clear words"); the rule's name and the code comments that say
  it (`slLayout.ts`, `generateCss.ts`, `shared/layouts.ts`, `SiteNav.vue`) follow, the name
  with the owner's approval.

Left for later: the two places (T-006, T-007). The IDE linter's `valid-heading-class`
would flag the prompt's label, which wears `sf-heading-2` on purpose (`PromptModal.vue`): the
rule becomes pages only, or the label changes. Its reader takes a component's classes from the
component's file, as the editor takes them from its drawn root: those written on its root, and
one set by a setting (`:class`) only as one that may be set. Whether a component's layout
classes must be written, not set by a setting, is settled with it.
