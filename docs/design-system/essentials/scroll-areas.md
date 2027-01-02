---
kind: spec
for: [theme, component, content, maintainers]
---

# Scrolling and pinned bars

A [scroll area](../../glossary.md#scroll-area) is a box whose content scrolls inside it, sideways
or up and down, when there's more than fits. An element [pinned](../../glossary.md#pinned) to one of
its edges stays there while the content scrolls under it, as a table's header row does.

<!-- begin class list: sl-scroll-x sl-scroll-y sl-scrollbars sl-squeeze sl-scroll-frame sl-pin-top sl-pin-right sl-pin-bottom sl-pin-left -->

```text
sl-scroll-x       A scroll area: content wider than it scrolls sideways
                  e.g. a row of chips too long for the screen
sl-scroll-y       A scroll area: content taller than it scrolls up and down
                  e.g. a long menu
sl-scrollbars     A scroll area whose scrollbars show, for content too big to find your way round
                  without them
                  e.g. a large grid or table
sl-squeeze        Keeps a cluster's items on one line by narrowing them: text wraps, icons and
                  controls keep their size
                  e.g. a menu row
sl-scroll-frame   A box round one scroll area whose edges can hold things outside the scrolling part
                  e.g. signs of more content, a carousel's arrows
sl-pin-top        Stays at its scroll area's top edge while content scrolls under it
                  e.g. a table's header row
sl-pin-right      Stays at its scroll area's right edge while content scrolls under it
sl-pin-bottom     Stays at its scroll area's bottom edge while content scrolls under it
                  e.g. a footer bar
sl-pin-left       Stays at its scroll area's left edge while content scrolls under it
```

<!-- end class list -->

An `sl-cluster` too wide for its box wraps its items onto more lines. Two classes keep it to one
line instead:

- `sl-scroll-x` makes it scroll: its items keep their natural width, so they neither wrap nor
  squeeze.
- `sl-squeeze` narrows its items to fit: text in them wraps, while icons and controls keep their
  size (an icon beside a sentence, a menu's row).

On any `sl-scroll-x`, a swipe that reaches the end stops there rather than scrolling the page,
and the scroll area's scrollbars are hidden, both ways, unless it wears `sl-scrollbars` as well.

**A table wider than its column** makes the whole page scroll sideways: a table is as wide as its
columns' widths add up to (two of 900px make it 1800px). Give it narrower columns, or put it in a
[scroll area](../../glossary.md#scroll-area), and only the scroll area scrolls. Here the scroll
area runs from edge to edge, and its content starts on the
[inset line](../../glossary.md#inset-line):

```html
<div class="sl-bleed">
	<div class="sl-scroll-x sl-inset-line">
		<table>
			<tr>
				<td>A wide column</td>
				<td>Another</td>
			</tr>
		</table>
	</div>
</div>
```

**Layout guarantee:** an edge of a [scroll area](../../glossary.md#scroll-area) that holds a
[pinned](../../glossary.md#pinned) element has no padding: `sl-scroll-x`'s left or right edge,
`sl-scroll-y`'s top or bottom edge. A pinned element sits right against that edge; padding there
would leave a strip where content scrolls past beside it. Other edges keep their padding.

**Layout guarantee:** a [pinned](../../glossary.md#pinned) element that is a child of a layout with
a gap between its items along the way it's pinned (beside an item pinned left or right, above or
below one pinned top or bottom) is told that gap's width in `--sfx-gap-beside`, and the gap stays.
Nothing moves when an element is pinned; the [theme](../../glossary.md#theme) covers the gap while
content passes under.

**Layout guarantee:** what's [pinned](../../glossary.md#pinned) in a
[scroll area](../../glossary.md#scroll-area) is drawn over that area's content only, never over
anything outside it. Of its pinned elements, one pinned to the top or bottom is drawn over one pinned
to the left or right, and one pinned both ways, to a side and to the top or bottom (a table's
corner heading), over both. An element inside
a pinned box is drawn with its box.

**Layout guarantee:** a table row (`<tr>`) has no `::before`, whatever the
[theme](../../glossary.md#theme): a browser lays one out as a cell before the row's first, which
moves the row's cells one column along.

**Pinned headings of rows and columns are a table.** A grid with a [pinned](../../glossary.md#pinned) heading row or column
holds data people read across and down, so it's a `<table>`: its cells sit edge to edge, each with
its own padding, and its pinned cells make one unbroken strip. A grid that wraps or [collapses](../../glossary.md#collapse) has no
steady column to pin.

**A table's row is pinned whole.** Pin the `<tr>` of a heading row at the top, or a totals row at
the bottom, rather than each of its cells: [pinned](../../glossary.md#pinned) as one box, it's drawn
as one while content passes under it, the corner where it meets a heading pinned to the side
included. A heading column has no element of its own, so its cells are pinned one by one.

**A pinned layout with pinned items of its own goes in a plain pinned box.** An element has one
`--sfx-gap-beside`: a [pinned](../../glossary.md#pinned) layout is told its parent's gap, so a pinned item inside it would be
told that too. Pin a plain box around the layout instead, and the layout tells its own pinned items
its own gap.

**Keep the box and the scroll area apart.** `sf-depth-*` styles a box as a
[surface](../../glossary.md#surface), such as a card; `sl-scroll-*` and `sf-is-overflow-*` style the
content scrolling inside a box. Put them on separate elements: the card outside, the
[scroll area](../../glossary.md#scroll-area) inside. On one element, whatever the
[theme](../../glossary.md#theme) does to scrolling content also lands on the card itself, and which
treatment that is depends on the theme.

**Caveat — nested scroll areas.** When one [scroll area](../../glossary.md#scroll-area) holds
another, the two can affect each other through their [pinned](../../glossary.md#pinned) elements.
The outer area can lose its padding at an edge, and what the [theme](../../glossary.md#theme) draws
there (a fade, say), because of a pinned element in the inner one. The inner area's pinned elements
can pick up the treatment the theme gives the outer area's. Rare, and never worse than that.

## For theme and component authors

**Component authors:** use `sl-scroll-x` or `sl-scroll-y` rather than writing overflow CSS, and
`sl-pin-*` rather than writing sticky CSS. Set `sf-is-overflow-*` on the
[scroll area](../../glossary.md#scroll-area) for each side with content hidden past it. Add
`sf-boundary-*` if a [pinned](../../glossary.md#pinned) element should be set apart from the
content under it. Add no class for how hidden content is shown: that's the
[theme](../../glossary.md#theme)'s.

Wrap the [scroll area](../../glossary.md#scroll-area) in an `sl-scroll-frame` when its edges should
show more than the theme draws on the scroll area itself: the theme's signs of more content, or your
own controls (a carousel's arrows) positioned on the frame. A look on the scroll area, such as a
fade drawn as a mask, applies to everything inside it, so anything drawn there fades with the
content. The frame is outside the scroll area, so what's drawn on the frame is untouched by it and
drawn over the scroll area. The frame
is optional: a scroll area without one gets only what the theme does to the scroll area itself.

**Theme authors:** there are four situations to style, each with its own selector:

- _A [scroll area](../../glossary.md#scroll-area) has hidden content on a side_:
  `sf-is-overflow-*`.
- _Content is passing under a [pinned](../../glossary.md#pinned) element_: `sl-pin-*` inside
  `sf-is-overflow-*` for the same side, as in `.sf-is-overflow-top .sl-pin-top`. Cover the gap
  beside it too, `--sfx-gap-beside` wide (0 where there's none), or content shows in the gap. A
  table row has no `::before`: draw on a row with its `::after`, placed absolutely, which a browser
  lays out as an empty last cell, as wide as the gap between cells.
- _An edge holds a pinned element_: `sf-is-overflow-*:has(.sl-pin-*)`. If your
  [theme](../../glossary.md#theme) fades edges, drop the fade there, or it covers the pinned
  element.
- _A framed scroll area has hidden content on a side_: `sl-scroll-frame:has(> .sf-is-overflow-*)`,
  drawn with the frame's own `::before` and `::after`.

The rules that look for a pinned element, a selector for an element inside another (`.a .b`) and
`:has()`, match at any depth, so they also find one in a scroll area nested inside, and a theme
can't scope its rules to avoid it. That is why nested scroll areas can affect each other.
