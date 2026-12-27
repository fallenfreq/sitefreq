---
kind: spec
for: [theme, component, content, maintainers]
---

# Responsive layouts

A layout can [collapse](../../glossary.md#collapse), stacking its items into one column when its
space is narrow, and an element can hide or show at the same widths. Both go by the width of a box
around them, not the screen's. In CSS this is a
[container query](../../glossary.md#container-query) (`@container`): it asks the width of the
nearest [container](../../glossary.md#container) around the element, a box marked to be queried,
where a media query asks the screen's.

The [breakpoints](../../glossary.md#breakpoint) are the site's own widths, xs, sm and md: one set,
the same under every [theme](../../glossary.md#theme). A site starts with these:

<!-- begin breakpoint widths -->

```text
xs   380px
sm   640px
md   768px
```

<!-- end breakpoint widths -->

They're written in one unit, whichever it is, so they can be put in order: 640px and 40rem can't
be until the page knows its font size. A breakpoint in another unit is refused when it's saved.

Three classes collapse a layout, one for each breakpoint. They stack Columns, a split or a grid
into one column, and turn a cluster's row into a column; on any other element they do nothing.

<!-- begin class list: sl-collapse-xs sl-collapse-sm sl-collapse-md -->

```text
sl-collapse-xs   Stacks its items into one column when the space around it is at or below the xs
                 breakpoint
sl-collapse-sm   Stacks its items into one column when the space around it is at or below the sm
                 breakpoint
sl-collapse-md   Stacks its items into one column when the space around it is at or below the md
                 breakpoint
```

<!-- end class list -->

The same breakpoints swap what shows. `sl-hide-below-*` hides an element at or below its
breakpoint, and `sl-show-below-*` shows it only then. Pair them to put a menu button in place of a
row of links.

<!-- begin class list: sl-hide-below-xs sl-hide-below-sm sl-hide-below-md sl-show-below-xs sl-show-below-sm sl-show-below-md -->

```text
sl-hide-below-xs   Hidden when the space around it is at or below the xs breakpoint
                   e.g. a row of links that a menu button replaces
sl-hide-below-sm   Hidden when the space around it is at or below the sm breakpoint
sl-hide-below-md   Hidden when the space around it is at or below the md breakpoint
sl-show-below-xs   Shown only when the space around it is at or below the xs breakpoint
                   e.g. the menu button that replaces a row of links
sl-show-below-sm   Shown only when the space around it is at or below the sm breakpoint
sl-show-below-md   Shown only when the space around it is at or below the md breakpoint
```

<!-- end class list -->

**Which box is the container.** A [container query](../../glossary.md#container-query) can't
query the box it styles, so an element queries the nearest [container](../../glossary.md#container)
around it. A container's width can't come from its content, so the system makes only a few boxes
containers. These layouts become one when a [collapsing](../../glossary.md#collapse) element is
anywhere inside them:

<!-- begin name list: COLLAPSE_HOSTS -->

`sl-stack`, `sl-cluster`, `sl-columns`, `sl-split`, `sl-center`, `sl-inset`, `sl-grid`

<!-- end name list -->

An [inset](../../glossary.md#inset) also becomes one when a box set to
[bleed](../../glossary.md#bleed) sits deeper in it than its own children (side-margins.md,
"Bleeding from inside a column"). Not one sized by its content ("Nothing sized by its content is a
container" below), nor a [placed box](../../glossary.md#placed-box) aligned sideways (`sl-over` with `sl-align-x-*`), nor one inside
a table cell, a cluster's or a cover's items or a layout aligned sideways, on any screen: there the
box doesn't bleed.

So the container an element queries is one of these:

- **A layout around it**: a [block](../../glossary.md#block) that
  [collapses](../../glossary.md#collapse), whether a layout block such as Columns or an element
  with the classes, queries the nearest of these layouts around it.
    - A layout straight in a column of a split, Columns or a grid, with none of these layouts
      between, queries the whole layout around it: Columns in a split's narrow side stack only when
      the whole split is narrow. To stack them by their column's width, put them in an `sl-stack` in
      that column.
    - A layout straight in an [inset](../../glossary.md#inset), with none of these layouts between,
      queries the inset's whole width, its side margins included, so it stacks later than its own
      width would make it, by the width of two margins. That's allowed: the difference is small, and
      Columns in a [full-bleed box](../../glossary.md#full-bleed-box) are common. To stack them by
      the width between the margins, put them in an `sl-stack` in the inset.
- **The document**, the box a page's [blocks](../../glossary.md#block) sit in (in the editor and on
  published pages), is always a [container](../../glossary.md#container), so a layout at the top of
  a page queries the page.
- **A layout that bleeds out of a document** (a top-level [block](../../glossary.md#block) set to
  [bleed](../../glossary.md#bleed), in a document shown in an [inset](../../glossary.md#inset)) is
  wider than the document, so it queries the box it bleeds into instead. A block that bleeds
  becomes a [container](../../glossary.md#container) when a
  [collapsing](../../glossary.md#collapse) element is anywhere inside it, so what's inside queries
  the block.

With 640px (sm) between an [inset](../../glossary.md#inset)'s margins, Columns straight in it stay
side by side, and Columns in a stack in it stack:

```html
<!-- Stacks only once the inset, margins included, is 640px or less -->
<div class="sl-bleed sl-inset">
	<div class="sl-columns sl-collapse-sm">
		<p>One</p>
		<p>Two</p>
	</div>
</div>

<!-- Stacks once the width between the margins is 640px or less -->
<div class="sl-bleed sl-inset">
	<div class="sl-stack">
		<div class="sl-columns sl-collapse-sm">
			<p>One</p>
			<p>Two</p>
		</div>
	</div>
</div>
```

**Nothing else is a container.** Being a [surface](../../glossary.md#surface) (`sf-depth-*`, such as
a card or a toolbar) doesn't make a box a [container](../../glossary.md#container): a surface sized
by its content would be 0 wide.

**Container query units** (`cqw`, `cqi`) are sized by the nearest
[container](../../glossary.md#container). The system decides which boxes are containers, so the box
they're sized by changes with where the [block](../../glossary.md#block) sits. They're flagged as a
[problem](../../glossary.md#problem) in any CSS, a block's
[inline style](../../glossary.md#inline-style) included.

**Nothing sized by its content is a container** (in a document). A
[container](../../glossary.md#container) takes no width from its content, so one there would be 0
wide. The system knows these boxes are sized by their content: table cells, a cluster's or a
cover's items, the items of a layout aligned sideways (`sl-align-x-*`), and the first column of a
split with no column widths set. Neither they nor anything inside them becomes a container, so what
they hold queries the next container outside them.

The system knows no others. A box can also be sized by its content through a
[block](../../glossary.md#block)'s [inline style](../../glossary.md#inline-style), such as
`display: flex` or `width: fit-content`. A layout inside it that can be a container still becomes
one when it holds a [collapsing](../../glossary.md#collapse) block, and is 0 wide. Such CSS on a box
that can hold blocks is flagged as a [problem](../../glossary.md#problem).

**A placed box aligned sideways is never a container** (`sl-over` with `sl-align-x-*`): it's as
wide as its content, so it would be 0 wide. One held to both sides follows the usual rules.

**In a document, hide and show query the page.** "Hide below md" means the page is at or below the
md [breakpoint](../../glossary.md#breakpoint), wherever the element sits. The query asks for the
document's [container](../../glossary.md#container) by name, so the layouts around the element
don't become containers for it.

**A hidden block leaves nothing behind.** It stays in the page, but the space between
[blocks](../../glossary.md#block), and dividers (`sf-divide-*`), count only the blocks shown at the
current width. So hiding a box's first or last block leaves no space or divider at that edge.

A long unbroken run of blocks in one box that each hide or show (hundreds, such as a desktop and a
mobile version of every paragraph) is slow to restyle. Blocks that hide together go in one box,
and the box hides: that costs nothing.

## For theme and component authors

**Containers and CSS.** A [container](../../glossary.md#container)'s width can't come from its
content: CSS calls this size containment. Component authors: containers of your own, and boxes your
CSS sizes by their content, follow the component rules (docs/design-system/components/README.md,
"Writing a component block"). A component's CSS that sizes a box by its content (a flex row,
`fit-content`) is unknown to the system, as a block's
[inline style](../../glossary.md#inline-style) is: a layout inside it that can be a container still
becomes one when it holds a [collapsing](../../glossary.md#collapse) block, and is 0 wide, and such
CSS on a box that can hold blocks is flagged as a [problem](../../glossary.md#problem).

**The app's own screens.** There, an element that hides or shows makes the layouts around it
[containers](../../glossary.md#container) too, as a [collapsing](../../glossary.md#collapse) one
does, and hide and show query the nearest layout around them that can be a container; with none,
the element always shows.

The screens don't follow the rule that nothing sized by its content is a container: their popovers
and menus sit inside rows, but aren't laid out by them. There, each component keeps collapsing
content out of its own boxes sized by their content. The system knows two such boxes on the screens
too: a menu that is a [direct child](../../glossary.md#direct-child) of a popover's
[scroll area](../../glossary.md#scroll-area), which the popover's own rule explains next, and a
[placed box](../../glossary.md#placed-box) aligned sideways.

**A popover is in the top layer**, outside the page's layout. What's inside one doesn't make the
layouts around the popover [containers](../../glossary.md#container), so a toolbar holding a closed
panel keeps its width. A popover holds its content in a [scroll area](../../glossary.md#scroll-area)
(`sl-scroll-y`), so a box taller than the screen scrolls as any scroll area does
(scroll-areas.md). Inside the popover, the usual rules make containers, so a panel with a width of
its own lays out its content by that width.

The exception is a menu that is the scroll area's [direct child](../../glossary.md#direct-child). A
menu is as wide as its items, so it is never a container, and what it holds queries the next
container out. To make a menu a container of its own width, put it in a box in the popover and give
either of them the width: no longer the scroll area's direct child, the menu becomes a container by
the usual rules.
