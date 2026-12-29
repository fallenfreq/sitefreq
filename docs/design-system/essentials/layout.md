---
kind: spec
for: [theme, component, content, maintainers]
---

# Layout

The `sl-` classes arrange boxes: one above another, side by side, in columns or a grid, or in a
centred reading column. Layout has its own prefix because how boxes are arranged is a separate
matter from how they look, so one element often wears both prefixes:

```html
<div class="sl-columns sf-depth-1 sf-variant-featured sf-gap-lg"></div>
```

`sf-` classes set [layout channels](../../glossary.md#layout-channel) that `sl-` classes read, as
`sf-gap-lg` sets the gap between those columns; never the other way round. A
[theme](../../glossary.md#theme) can change a layout's sizes, but never what the layout does.

## Layout primitives

The basic layouts, each a class on the box it lays out:

<!-- begin class list: sl-stack sl-cluster sl-columns sl-split sl-center sl-inset sl-cover sl-grid -->

```text
sl-stack     Places its blocks one above another
sl-cluster   Places its items side by side, wrapping onto new lines when they don't fit
             e.g. a row of buttons, a list of tags
sl-columns   Places its items in columns side by side, equal or in set proportions
             e.g. three cards in a row
sl-split     Two sides, side by side: one keeps its width, the other takes the rest
             e.g. a menu beside content, a label beside its field
sl-center    Makes it a centred reading column, no wider than a comfortable line length
             e.g. an article's text
sl-inset     Places its blocks one above another inside side margins; its content starts on the
             margins' inner edge (the inset line)
             e.g. a page
sl-cover     Fills at least the screen's height, its content centred
             e.g. an empty state, a hero section, a sign-in form
sl-grid      Places its items in as many equal columns as fit, each at least a set width
             e.g. a gallery of cards
```

<!-- end class list -->

The editor has a [component block](../../glossary.md#component-block) for five of these: Stack
(`sl-stack`), Columns (`sl-columns`), Split (`sl-split`), Centre (`sl-center sl-stack`) and Cover
(`sl-cover`). Each is the same layout with settings, such as a Columns block's number of columns;
a plain block with the class is the same layout written by hand. A Card isn't a layout: it's a box
at [depth](../../glossary.md#depth) 1 that arranges nothing.

`sl-columns` and `sl-split` aren't versions of one layout. `sl-columns` shares out its width in
proportion: with nothing set, one equal column per item, all on one row; or in the columns the
author sets (`--sl-cols`, below). `sl-split` is fixed plus flexible: one side keeps its width, the
other takes the rest.

Some layouts read their sizes from a [custom property](../../glossary.md#custom-property) set in
the box's [inline style](../../glossary.md#inline-style), such as `style="--sl-cols: 1fr 2fr"`:

- `sl-columns` its columns from `--sl-cols`, written as CSS's `grid-template-columns`: `1fr 2fr`
  makes two, the second twice as wide (one equal column per item when unset).
- `sl-grid` its columns' minimum width from `--sl-min` (250px when unset).
- `sl-split` its sides' widths from `--sl-template` (when unset, the first side as wide as its
  content and the second the rest).
- `sl-center` its maximum width, the [measure](../../glossary.md#measure), from `--sl-measure`
  (65ch when unset).
- `sl-cover` its minimum height from `--sl-cover-min` (the screen's height when unset).

**A column narrower than what's in it.** `sl-columns`' equal columns with no `--sl-cols` and the
one column of a layout that has [collapsed](../../glossary.md#collapse) can get narrower than what's
in them, and `sl-grid`'s columns can too, though never narrower than their minimum width. Something
wider spills out of its column, or, in a [scroll area](../../glossary.md#scroll-area), scrolls
there. Other columns, such as `sl-split`'s sides side by side and the Columns and Split blocks'
columns, widen to fit what's in them, which can widen the page; a scroll area placed directly in
one of them doesn't widen it. A code block never widens a column: a line too long for it scrolls in
the block, or wraps where the box is as wide as what's in it (a table's cell, a cluster's item). In
`--sl-cols` and `--sl-template`, a column written `1fr` widens to
fit what's in it, and one written `minmax(0, 1fr)` can get narrower.

**One arrangement per box.** A box takes one of the classes that arrange what's inside it: a
layout that spaces its items with a gap, or `sl-scroll-frame`, which wraps one
[scroll area](../../glossary.md#scroll-area) (scroll-areas.md) and spaces nothing with a gap. The
layouts that space their items with a gap:

<!-- begin name list: GAP_LAYOUTS -->

`sl-stack`, `sl-cluster`, `sl-columns`, `sl-row`, `sl-split`, `sl-grid`, `sl-inset`, `sl-cover`

<!-- end name list -->

Two on one box clash where they set the same CSS property, so the box gets parts of each: a box
with both `sl-columns` and `sl-scroll-frame` has one column. To have both, put one box inside the
other.

`sl-center` and `sl-aspect-*` don't arrange what's inside: one makes the box a centred column, the
other gives it an [aspect ratio](../../glossary.md#aspect-ratio), so either can go with an
arrangement. The Centre block is `sl-center sl-stack`, a centred column whose
[blocks](../../glossary.md#block) are spaced as a stack's (a centred stack is padded only at its
sides).

A [component block](../../glossary.md#component-block)'s own layout is its arrangement. Stack,
Centre, Columns, Split and Cover each have one, so none of them takes another arrangement class:
not `sl-row` to make it a row of a grid, nor `sl-inset` to give it side margins. A Card and a plain
block arrange nothing, so either can take any one arrangement class. To make a row of a grid, or a
[full-bleed box](../../glossary.md#full-bleed-box) (an [inset](../../glossary.md#inset) that
[bleeds](../../glossary.md#bleed), `sl-bleed sl-inset`), use a Card or a plain block.

The alignment classes work with any layout. On every layout, x is sideways and y is up and down.

<!-- begin class list: sl-align-y-start sl-align-y-center sl-align-y-end sl-align-x-start sl-align-x-center sl-align-x-end -->

```text
sl-align-y-start    Puts its content at the top
sl-align-y-center   Puts its content in the middle, up and down
sl-align-y-end      Puts its content at the bottom
sl-align-x-start    Puts its content at the start of the line: the left in left-to-right text
sl-align-x-center   Puts its content in the middle, sideways
sl-align-x-end      Puts its content at the end of the line: the right in left-to-right text
```

<!-- end class list -->

Aligned sideways, a layout's items take their content's width instead of the full width. On a
stack, y alignment shows only when the stack is taller than its content. `sl-cover` centres its
content unless it's given an alignment. On a [placed box](../../glossary.md#placed-box)
(`sl-over`), the alignment classes say where it sits (placing-over.md).

A row of items side by side (`sl-columns`, `sl-split`, `sl-grid`, `sl-row`) stretches them to its
height unless it's aligned. An aspect ratio (`sl-aspect-*`) counts as a height of the block's own:
a block with one keeps its aspect ratio at the top of the row instead of stretching (and widening
to keep its aspect ratio). A centred column (`sl-center`) is as wide as its
[measure](../../glossary.md#measure) allows in a row, a stack or an
[inset](../../glossary.md#inset), not as wide as its text; in a layout aligned sideways it takes its
content's width, as the other items do.

**A picture's space before it loads.** Until its file arrives a picture has no height, and the
page grows when it does, unless the picture has a size of its own. It has one in any of three
ways:

- its width and height in the HTML (the file's);
- an [aspect ratio](../../glossary.md#aspect-ratio) with a [fit](../../glossary.md#fit) on the
  picture itself (`sl-aspect-*` with `sl-object-cover`, `-contain` or `-fill`);
- being the only [block](../../glossary.md#block) in a frame with an aspect ratio and a fit.

An aspect ratio alone isn't enough: the width still comes from the file. A size in the picture's
[inline style](../../glossary.md#inline-style) doesn't count, so that a picture's size is given
one way only.

A frame is a plain box, or a [component block](../../glossary.md#component-block) with a layout
that spaces its items with a gap. A component block holds its blocks in an inner box of its own.
Such a layout makes that inner box draw nothing
([`display: contents`](../../glossary.md#display-contents)), so the picture is the layout's own
item; a Card with no layout keeps the inner box, and its aspect ratio and fit don't reach the
picture inside (docs/design-system/components/README.md, "A layout's content box draws nothing").
So a Card that frames a picture takes a layout too, such as `sl-stack`.

<!-- begin class list: sl-aspect-16-9 sl-aspect-4-3 sl-aspect-1-1 sl-aspect-9-16 sl-object-cover sl-object-contain sl-object-fill sl-object-none -->

```text
sl-aspect-16-9      A wide aspect ratio, 16 wide to 9 high
                    e.g. a video
sl-aspect-4-3       An aspect ratio 4 wide to 3 high
                    e.g. a photo
sl-aspect-1-1       As wide as it is tall
                    e.g. a thumbnail
sl-aspect-9-16      A tall aspect ratio, 9 wide to 16 high
                    e.g. a phone video
sl-object-cover     Its picture fills its box, cropped to fit
                    e.g. a card's photo
sl-object-contain   Its picture shows whole inside its box, leaving space beside it, or above and
                    below it
sl-object-fill      Its picture is stretched to fill its box exactly
sl-object-none      Its picture shows at its own size, cut off by its box
```

<!-- end class list -->

**Rows that share columns.** `sl-row` on a child of a grid layout (`sl-split`, `sl-columns`,
`sl-grid`) makes it span every column and put its own children on the parent's columns (CSS's
subgrid). Separate rows then line up as if their cells were in one grid: forms with a label beside
each field, lists of keys and values, menus with a column of shortcuts.

<!-- begin class list: sl-row -->

```text
sl-row   A row of a grid layout that spans every column and places its own items on the layout's
         columns, so separate rows line up
         e.g. a form's names and fields
```

<!-- end class list -->

```html
<div class="sl-split sf-gap-2xs">
	<div class="sl-row sl-align-y-center">
		<label for="a">Name</label>
		<input id="a" />
	</div>
	<div class="sl-row sl-align-y-center">
		<label for="b">Longer name</label>
		<input id="b" />
	</div>
</div>
```

- A row's children fill its columns in order; any extra ones wrap onto a new line within the
  row. To keep a group (a field and its buttons) in one cell, wrap it in one element.
- The parent's gaps and [collapse](../../glossary.md#collapse) apply: `sl-split sl-collapse-sm`
  stacks each label above its field when its space is narrow.
- `sl-row` changes only where cells are drawn. Reading and tab order stay the order in the HTML,
  so don't reorder cells visually. Screen readers don't announce rows and columns; data people
  navigate as a table stays a `<table>`.

## Theme contract

A [theme](../../glossary.md#theme) can change layout's **sizes** through the
[tokens](../../glossary.md#token) the layout classes read: the spacing steps behind gap and padding
(spacing.md), and the page's margin and width (`--sf-spacing_page`, `--sf-width_page`;
side-margins.md, "How wide the margins are"). Authors pick a gap or padding with an `sf-` class
(`sf-gap-md`, `sf-padding-lg`); the theme decides what size each
[scale step](../../glossary.md#scale-step) is. A [surface](../../glossary.md#surface)'s padding has
a rule of its own, as an [inset](../../glossary.md#inset) on the surface uses that padding for its
side margins: boxes.md, "Padding goes through --sf-padding".

A theme can't change layout's **behaviour**. `sl-columns` is always a grid. `sl-split` always has
one fixed side and one flexible. No theme can make `sl-stack` horizontal. What each `sl-` class
does, and what two mean together (a cluster that scrolls, a [bleed](../../glossary.md#bleed)
inside an inset), is the maintainers' decision, not a theme's. It's
[fixed CSS](../../glossary.md#fixed-css), the same under every theme, in a
[cascade layer](../../glossary.md#cascade-layer) after the `sf-` classes' (cascade-layers.md). A
theme's own rules on `sl-` classes go in that layer too and win a tie with it, so they set looks
only, such as a [pinned](../../glossary.md#pinned) element's shadow or arrows on a scroll frame.
