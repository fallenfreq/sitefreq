---
kind: spec
for: [theme, component, content, maintainers]
---

# Introduction

The design system is a small [vocabulary](../glossary.md#vocabulary) of CSS classes written on a
page's [blocks](../glossary.md#block). The active [theme](../glossary.md#theme) decides how they
look, so the same page looks different under different themes with nothing in it changed.

```html
<div class="sl-columns sf-depth-1 sf-variant-featured sf-gap-lg"></div>
```

Its classes have two prefixes:

- **`sf-`** for looks and meaning: [element markers](../glossary.md#element-marker),
  [bundles](../glossary.md#bundle), [variants](../glossary.md#variant),
  [context](../glossary.md#context-class) and [state classes](../glossary.md#state-class), and
  classes that set one property to a [token](../glossary.md#token)'s value (`sf-fg_primary`,
  `sf-text-xl`).
- **`sl-`** for layout: stacks, clusters, grids, splits and more.

## Three actors

Three actors share the [vocabulary](../glossary.md#vocabulary): the theme, component and content
authors. Each can work without knowing about the others.

**Theme author** decides how the `sf-` classes look, through the [tokens](../glossary.md#token)'
values and their own rules for classes (docs/design-system/themes/README.md).

**Component author** writes classes into a component's own markup: a `Card` might always wear
`sf-depth-1`, and a `Dialog` `sf-depth-3`. These choices are in the component's code.

**Content author** writes the page. Mostly that's text and pictures; beyond that, they can put
content in a ready-made component (whose classes come with it), or in a plain
[block](../glossary.md#block) and give it classes themselves in the editor. Their choices are
saved as classes, which stay with the content.

## What to read

The Guide is in one order, from the essentials to the in-depth sections; the Reference is for
looking up a class, a [token](../glossary.md#token), a validator rule or a word. Examples are
written as a component's file writes them; a page's HTML is narrower (page-format.md, "A page's
HTML and a component's file").

- **Content authors**: Essentials, and [Element markers](../glossary.md#element-marker) in
  Components, skipping each page's section "For theme and component authors".
- **Component authors**: the whole Guide but the pages on our
  [root theme](../glossary.md#root-theme), at the end of Themes.
- **Theme authors**: the whole Guide but how to write a
  [component block](../glossary.md#component-block)
  (docs/design-system/components/README.md, "Writing a component block").
- **Maintainers**: all of it, and their own pages, at the end.

## The Guide

### Essentials

- `essentials/naming.md`: How classes and [tokens](../glossary.md#token) are named.
- `essentials/layout.md`: Layout.
- `essentials/side-margins.md`: Side margins and full-width boxes.
- `essentials/responsive.md`: Responsive layouts.
- `essentials/scroll-areas.md`: Scrolling and [pinned](../glossary.md#pinned) bars.
- `essentials/placing-over.md`: Placing a box over another.
- `essentials/boxes.md`: Depth, [loudness](../glossary.md#loudness), size and variants.
- `essentials/colour.md`: Colour.
- `essentials/text.md`: Text.
- `essentials/spacing.md`: Spacing.
- `essentials/corners-lines-shadows.md`: Corners, lines and shadows.
- `essentials/context-and-states.md`: Context and states.
- `essentials/page-format.md`: A page's HTML.

### Components

- `components/cascade-layers.md`: [Cascade layers](../glossary.md#cascade-layer).
- `components/README.md`: Components.
- `components/element-markers.md`: [Element markers](../glossary.md#element-marker).

### Themes

- `themes/README.md`: Themes.
- `themes/root-theme/README.md`: Our [root theme](../glossary.md#root-theme).
- `themes/root-theme/parts.md`: Our root theme's parts.

### Changing the vocabulary

- `changing-the-vocabulary.md`: Changing the [vocabulary](../glossary.md#vocabulary).

## Reference

- `reference/classes.md`: Every class.
- `reference/tokens.md`: Every [token](../glossary.md#token).
- `reference/validator-rules.md`: Validator rules.
- `docs/glossary.md`: Glossary.

## For maintainers

- `maintainers/how-its-built.md`: How it's built.
- `maintainers/references.md`: sf/sl References.
- `docs/editor.md`: The editor.
