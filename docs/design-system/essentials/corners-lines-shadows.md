---
kind: spec
for: [theme, component, content, maintainers]
---

# Corners, lines and shadows

A [theme](../../glossary.md#theme) sets how rounded a box's corners are, how thick lines are, the
shape and colour of shadows, and how much a box blurs what's behind it, each with
[tokens](../../glossary.md#token). A page builder rounds a box's corners with an `sf-radius-*` class
and gives it a shadow with `sf-shadow-*`; `sf-boundary-*` sets a box apart from what's around it,
and `sf-divide-*` its children from each other. Line widths and blur have no classes: theme and
component CSS reads their tokens.

<!-- begin token list: --sf-radius-* --sf-stroke-* --sf-shadow-* --sf-blur-* -->

```text
--sf-radius-*   How rounded a box's corners are; full gives fully rounded ends
                steps: 0, 1, 2, 3, full
                classes: sf-radius-*
--sf-stroke-*   How thick a line is
                steps: 1, 2, 3
--sf-shadow-*   A box's shadow, for how far above what's beneath it the box seems, from just above
                (sm) to well above (xl)
                steps: sm, md, lg, xl
                classes: sf-shadow-*
--sf-blur-*     How much a box blurs what's behind it, from a little to more
                steps: sm, md
```

<!-- end token list -->

A shadow's colour and how strongly it shows are [semantic tokens](../../glossary.md#semantic-token)
of their own:

<!-- begin token list: --sf-shadow --sf-shadow-opacity -->

```text
--sf-shadow           The colour of the theme's shadows
                      classes: sf-bg-shadow, sf-color-shadow, sf-border-shadow,
                      sf-shadow-color-shadow
--sf-shadow-opacity   How strongly shadows show
```

<!-- end token list -->

## Utility classes

Each class sets one CSS property to one [scale step](../../glossary.md#scale-step) of its range, and
is named as its [token](../../glossary.md#token) is (naming.md, "Naming convention"):

```text
sf-radius-3        border-radius:   var(--sf-radius-3)
sf-shadow-md       box-shadow:      var(--sf-shadow-md)
```

A shadow class draws its token's shadow, in that shadow's own colour. Another colour is picked as a
background's is, with a colour class and an [alpha](../../glossary.md#alpha) class beside it:
`sf-shadow-color-*` with `sf-shadow-alpha-*` (colour.md).

## Boundary

A boundary class sets an element apart from what's around it, on its own sides. Each is a
[bundle](../../glossary.md#bundle): the [theme](../../glossary.md#theme) decides how, with a border
or several properties together (a line's thickness, style and colour, more space). The part after
the hyphen names a side, not a [scale step](../../glossary.md#scale-step).

<!-- begin class list: sf-boundary-top sf-boundary-bottom sf-boundary-left sf-boundary-right sf-boundary-x sf-boundary-y sf-boundary -->

```text
sf-boundary-top      Set apart from what's around it on its top side
sf-boundary-bottom   Set apart from what's around it on its bottom side
sf-boundary-left     Set apart from what's around it on its left side
sf-boundary-right    Set apart from what's around it on its right side
sf-boundary-x        Set apart from what's around it on its left and right sides
sf-boundary-y        Set apart from what's around it on its top and bottom sides
sf-boundary          Set apart from what's around it on every side
```

<!-- end class list -->

## Divide

A divide class sets an element's children apart from each other, and the parent wears it. Like a
boundary, it's a [bundle](../../glossary.md#bundle). `sf-divide-y` goes with `sl-stack`, and
`sf-divide-x` with `sl-cluster` or `sl-columns`. A child hidden at the current width
(`sl-hide-below-*`, `sl-show-below-*`) doesn't count, so dividers go only between the children
shown: hiding the first leaves none at the top (responsive.md, "A hidden block leaves nothing
behind").

<!-- begin class list: sf-divide-x sf-divide-y -->

```text
sf-divide-x   Its children are set apart from each other, side by side
sf-divide-y   Its children are set apart from each other, one above another
```

<!-- end class list -->

## For theme and component authors

**Cascade layers.** Boundary and divide classes are [bundles](../../glossary.md#bundle), in the
`sf-bundle` [cascade layer](../../glossary.md#cascade-layer). The radius and shadow classes are in
`sf-utility`, a later layer, so where a bundle and one of them set the same property on one element,
the utility class wins (cascade-layers.md).

**Divide's line.** Theme authors: the [fixed CSS](../../glossary.md#fixed-css) draws the line
between a divide's children, only between those shown at the current width, so a hidden child
leaves no line behind (docs/design-system/themes/README.md, "Rules are written for the page's
HTML"). Your theme draws it by setting the divider, `--sf-divider`, on the divide class
(docs/design-system/themes/README.md, "Parts the app reads").

### Shadows

**What a shadow token holds.** Theme authors: each `--sf-shadow-*` is one whole shadow, as
`box-shadow` writes a single one: its offsets, blur, spread and colour, and whether it's
[inset](../../glossary.md#inset) (`--sf-shadow-lg: 0 6px 20px 0 rgb(0 0 0 / 0.12)`). A shadow's
colour can read the shadow colour and strength [tokens](../../glossary.md#token) (`--sf-shadow`,
`--sf-shadow-opacity`), so setting those changes every shadow that reads them.

**How a shadow class draws it.** A shadow class (`sf-shadow-md`) draws its
[token](../../glossary.md#token)'s shadow, in `--sf-shadow-color` where that's set, and otherwise in
the token's own colour.

`--sf-shadow-color` and `--sf-shadow-alpha` are [pair properties](../../glossary.md#pair-property)
(colour.md, "Pair properties"), with one step more than a background's pair. A background's colour
class sets `background-color` itself; a shadow's colour class can't set `box-shadow`, which needs
the shape too. So `sf-shadow-color-*` sets `--sf-shadow-color` to its colour at
`--sf-shadow-alpha`, `sf-shadow-alpha-*` sets `--sf-shadow-alpha`, and the shadow class reads
`--sf-shadow-color`: the shape, the colour and its [alpha](../../glossary.md#alpha) are three
classes, each changed alone.

A shadow's colour is the box's own: a shadowed box inside one with a coloured shadow keeps the
theme's shadow colour unless it sets its own.

A page can also set `--sf-shadow-color` in its own [inline style](../../glossary.md#inline-style)
(`style="--sf-shadow-color: ..."`): its `--sf-` prefix marks it as a
[custom property](../../glossary.md#custom-property) an author may write there (naming.md, "For
theme and component authors"). Like any inline style, it beats the classes in every
[cascade layer](../../glossary.md#cascade-layer).

**In your own CSS.** `var(--sf-shadow-md)` is the whole shadow, colour included, for `box-shadow`
as it is.
