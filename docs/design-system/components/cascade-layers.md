---
kind: spec
for: [theme, component, maintainers]
---

# Cascade layers

The design system's CSS goes in [cascade layers](../../glossary.md#cascade-layer), and the layers
decide which rule wins, whatever order the rules are written in. Each kind of CSS has its layer;
within one layer, a modifier wins its ties.

```css
@layer reset, ui, sf-element, sf-bundle, sf-variant, sf-context, sf-semantic, sf-utility, sf-state, sl-layout, high-contrast;
```

The layers are listed lowest first; an [inline style](../../glossary.md#inline-style) beats them
all.

| Layer           | Holds                                                                                                                                                                                                                                                            |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reset`         | The starting point: browsers' differences evened out, their default styles for elements cleared, and the [fixed CSS](../../glossary.md#fixed-css)'s defaults, which any value set elsewhere beats (the space between a page's blocks, a stack's padding). Lowest |
| `ui`            | Components' `<style>` blocks: above the reset, below every other layer                                                                                                                                                                                           |
| `sf-element`    | [Element markers](../../glossary.md#element-marker): the theme's look for an element (`table.sf`, `code.sf`) and for a kind of thing HTML has no element for (`sf-chip`); and a theme's rules naming only layout classes                                         |
| `sf-bundle`     | [Bundles](../../glossary.md#bundle): classes that set several properties for one meaning ([depth](../../glossary.md#depth), heading, [loudness](../../glossary.md#loudness), size, boundary, divide)                                                             |
| `sf-variant`    | `sf-variant-*`: change some of a bundle's properties to show intent                                                                                                                                                                                              |
| `sf-context`    | `sf-is-*`, `sf-flush`: [context classes](../../glossary.md#context-class), set by code or written by the author (overflowing, [stuck](../../glossary.md#stuck), touching the screen's edge, and so on)                                                           |
| `sf-semantic`   | A class made for each [semantic token](../../glossary.md#semantic-token), setting one property to it (`sf-fg_primary`)                                                                                                                                           |
| `sf-utility`    | Classes that set one property to a [scale step](../../glossary.md#scale-step) (`sf-text-xl`), and the editor's colour and [alpha](../../glossary.md#alpha) classes, which work in pairs                                                                          |
| `sf-state`      | `sf-on-*`: [state classes](../../glossary.md#state-class), and rules for keyboard focus, above `sf-utility` so hover and focus win over its classes                                                                                                              |
| `sl-layout`     | `sl-*`: layout, above the [theme](../../glossary.md#theme)'s `sf-` layers, so it wins where it sets a property                                                                                                                                                   |
| `high-contrast` | The app's fixed rules for [high contrast](../../glossary.md#high-contrast), for every theme (docs/design-system/themes/README.md, "High contrast"). Highest                                                                                                      |

An author starts from bundles, and a [variant](../../glossary.md#variant) changes only the bundle
properties it sets (boxes.md, "Variants"). A class that sets one property (in `sf-semantic` or
`sf-utility`) changes just that property, and outranks a variant: a property the author set
outright beats what a bundle means.

`sf-utility` holds two groups of classes: those set to a scale step (`sf-text-xl`), and the
editor's colour and alpha pairs (`sf-bg-primary-5` with `sf-bg-alpha-3`). Both are written as
`@layer sf-utility` blocks, so they share one cascade order.

`sl-` classes decide the layout. Most set properties no `sf-` class sets; where both set one, the
layout class wins, as `sl-layout` is above every `sf-` layer. `sl-inset` and `sl-inset-line` on a
[surface](../../glossary.md#surface) are the usual case: they replace its side padding with the
[inset](../../glossary.md#inset)'s side margins, and its top and bottom padding stay
(side-margins.md, "How wide the margins are"). A layout class's defaults are the exception: they're
in `reset`, so any value set elsewhere beats them.

Every rule for a class, the [root theme](../../glossary.md#root-theme)'s and other themes' alike,
must be inside its layer's `@layer` block. A theme's [token](../../glossary.md#token) values
(`.theme-x { --sf-name: … }`) are the exception: they don't need a layer.

Why: CSS outside any layer beats all CSS in a layer, whatever its
[specificity](../../glossary.md#specificity), so a rule written outside a layer would quietly undo
the order. Token values are [custom properties](../../glossary.md#custom-property), which cascade
one property at a time, by specificity.

## A rule naming several classes

A rule that names several classes, or an element and classes, goes in the
[cascade layer](../../glossary.md#cascade-layer) of its highest class, the one latest in the order:
`.sf-depth-1.sf-variant-featured` goes in `sf-variant`, and a
[compound selector](../../glossary.md#compound-selector) of an
[element marker](../../glossary.md#element-marker) and a [depth](../../glossary.md#depth)
(`.sf-drag-handle.sf-depth-1`) in `sf-bundle`. An element in the selector doesn't count:
`button.sf-variant-danger` goes in `sf-variant`, and `table.sf` in `sf-element`.

A rule can also name a second element, as in "a [pinned](../../glossary.md#pinned) header while its
[scroll area](../../glossary.md#scroll-area) has hidden content above" (`.sf-is-overflow-top
.sl-pin-top`). That element's classes count too, so this rule goes in `sf-context`, from the scroll
area's class, and beats the header's depth and variant looks.

Layout classes (`sl-`) never count, as they aren't the theme's
([fixed CSS](../../glossary.md#fixed-css)). A rule naming only layout classes goes in `sf-element`,
the lowest layer a theme writes in, so any class's look beats it. An example is the arrows a theme
draws on a scroll frame (`.sl-scroll-frame:has(> .sl-scroll-x)::before`).

A rule that applies only while the element has keyboard focus is the exception to all of these: it
goes in `sf-state`, whatever its classes, as keyboard focus is a state with no class
(context-and-states.md, "Which states an element shows"). `.sf-is-error:focus-visible` goes in
`sf-state`.

When two rules in one layer still clash, the order number decides ("Ties within a layer"). A rule
naming several classes uses the highest of theirs.

## Ties within a layer

When two classes on one element set the same property in the same layer, with equal
[specificity](../../glossary.md#specificity), **a modifier beats the thing it modifies**, whatever
the two names' alphabetical order: `sl-split sl-align-y-end` aligns to the end, and `sf-size-xs`
sets the padding of an `sf-depth-1` card. For `sf-` classes, each class carries an order number
(0 unless set) that settles these ties; modifiers such as `sf-size-*` carry a higher one. The
number only breaks ties: it never crosses layers and never beats a more specific
[compound selector](../../glossary.md#compound-selector). It belongs to the
[vocabulary](../../glossary.md#vocabulary), so [themes](../../glossary.md#theme) can't change it.
`sl-` classes are [fixed CSS](../../glossary.md#fixed-css), where modifiers (`sl-align-*`,
`sl-inset-line`) are written after the layouts they modify.

Themes restyle classes; they don't outrank compound selectors. A theme's rule for a class beats the
[root theme](../../glossary.md#root-theme)'s rule for the same class in the same layer, whatever
their order numbers, and the nearest theme wins when themes nest. It doesn't beat a more specific
compound selector of the root theme's (`.sf-depth-1.sf-loudness-3`). The order number settles ties
only among the root theme's rules, or among one theme's.

Why: a theme's rules are scoped to the theme, the root theme's to the whole page, and a scope adds
no specificity. CSS ranks rules by specificity first; then the nearer scope first; and only then by
the order the rules are written in. The order number sets it among one theme's rules, and a theme's
rules come after the root theme's, so a theme on `<html>` wins too.

Theme authors: a theme that restyles what a modifier changes (a
[depth](../../glossary.md#depth)'s padding, which a size sets) restyles the modifier too, in its own
rules.

Why: the theme's rule for the depth beats the root theme's rule for the size, so without its own
size rules the size would stop changing the padding.

Alignment isn't a theme's to change, as a theme's rules on `sl-` classes set looks only (layout.md,
"Theme contract").

Why: a theme's rule for a layout's own alignment would also beat the alignment modifiers
(`sl-align-*`), as its rule for a depth beats a size's.
