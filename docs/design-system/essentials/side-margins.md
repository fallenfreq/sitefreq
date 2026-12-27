---
kind: spec
for: [theme, component, content, maintainers]
---

# Side margins and full-width boxes

A page's content lines up inside its side margins, the room an [inset](../../glossary.md#inset)
keeps at its sides (not CSS `margin`). A box can [bleed](../../glossary.md#bleed) across them to the
edges, such as a picture from one side of the screen to the other, and a box that bleeds can still
keep its content in line with the page's. It can bleed from inside a stack or a layout that has
collapsed too, such as a picture in a section's column on a phone.

`sl-inset` is a stack whose children sit inside side margins. The inner edge of those margins is
the [inset line](../../glossary.md#inset-line): where content starts. `sl-bleed` on a
[direct child](../../glossary.md#direct-child) lets it span the margins and reach the inset's edges,
and on a box deeper in, inside one full-width column, too ("Bleeding from inside a column" below);
`sl-inset-line` on any element puts its content back on the inset line.

<!-- begin class list: sl-bleed sl-inset-line -->

```text
sl-bleed        Reaches across its inset's side margins to its edges
                e.g. a full-width picture, a full-bleed box
sl-inset-line   Puts its content back on the inset line while its box spans the margins
                e.g. a full-bleed box's text lined up with the page's text
```

<!-- end class list -->

A page with a title on the inset line, a picture edge to edge, and a coloured box whose background
runs edge to edge while its content stays on the line:

```html
<div class="sl-inset">
	<h1>Title</h1>
	<!-- on the inset line -->
	<img class="sl-bleed" src="hills.jpg" alt="Hills at dawn" width="1600" height="900" />
	<!-- edge to edge -->
	<div class="sl-bleed sf-depth-1 sl-inset-line">
		<!-- background edge to edge, -->
		…
		<!-- content on the inset line -->
	</div>
</div>
```

**How wide the margins are**

A [theme](../../glossary.md#theme) sets two lengths for the page:

<!-- begin token list: --sf-spacing_page --sf-width_page -->

```text
--sf-spacing_page   The room between the screen's edges and the page's content
--sf-width_page     The widest the page's content gets
```

<!-- end token list -->

The outermost [inset](../../glossary.md#inset) has the page margin, `--sf-spacing_page`, at each
side. Its content column stops growing at the page width, `--sf-width_page`. Past it the column
centres and the margins grow to fill the rest; [bleeding](../../glossary.md#bleed) children still
reach the screen's edges, and the [inset line](../../glossary.md#inset-line) moves with the column.
A very large page width turns the limit off. Every page gets the limit: a page can't opt out of it.

A raised box that is an inset, such as a card (`sf-depth-1 sl-inset`, or
[depth](../../glossary.md#depth) 2 or 3), uses its own padding as its margins instead, whatever
padding the theme gives it. The card looks unchanged, its children can bleed to its edges, and
everything inside lines up with the card instead of the page. The page width doesn't apply
inside it: the card's column is its full width.
Any other inset, one on depth 0 (the page's [surface](../../glossary.md#surface)) included, is a
plain inset.

For an inset inside another, its margins depend on whether it bleeds:

- One that bleeds carries the same margin, so the two share one inset line. A raised box does too,
  as its edges are then the parent inset's edges: a coloured
  [full-bleed box](../../glossary.md#full-bleed-box) (`sl-bleed sl-inset sf-depth-1`) keeps the
  page's inset line. Where `sl-bleed` does nothing (no inset around it), the card keeps its own
  padding.
- One that doesn't bleed sits inside the inset line, so its content moves in by another margin.

Every plain inset applies the page width again: inside a box wider than the page width (a
screen-wide card that isn't itself an inset), its content centres at the page width.

**Putting content on the inset line**: `sl-inset-line` sets the element's side padding so its
content starts on the [inset line](../../glossary.md#inset-line) of the [inset](../../glossary.md#inset)
it sits in. The padding is worked out from the width of the box the element is in, so it lands on
the line only when the element spans that width: use it on a [bleeding](../../glossary.md#bleed)
child, or on something that spans the screen outside any inset (a toolbar). Outside any inset there
is no page column, so its content sits one page margin from the screen's edge at any width.

The common cases, and their classes:

| Want                                                                 | Classes                                                                                                  |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Image or [block](../../glossary.md#block) edge to edge               | `sl-bleed`                                                                                               |
| [Full-bleed box](../../glossary.md#full-bleed-box), stack of content | `sl-bleed sl-inset` (children can bleed again)                                                           |
| Full-bleed box or bar, row of controls                               | `sl-bleed sl-inset-line`                                                                                 |
| Scrolling table: starts on the inset line, scrolls to the edge       | box with no padding `sl-bleed`, [scroll area](../../glossary.md#scroll-area) `sl-scroll-x sl-inset-line` |
| Screen-wide bar, content full width (a toolbar)                      | `sl-inset-line`, outside any inset                                                                       |
| Screen-wide bar, content lines up with the page (a nav)              | wrapper `sl-inset`, bar `sl-bleed sl-inset-line`                                                         |

A padded box around an `sl-inset-line` element adds its padding: the content ends up one padding
further in.

In a scroll area that is also `sl-inset-line`, a [pinned](../../glossary.md#pinned) item
(`sl-pin-*`) sits at the scroll area's edge, not on the inset line: the edge that holds it drops
`sl-inset-line`'s padding, as it drops any padding (scroll-areas.md, "Layout guarantee").

**Bleeding from inside a column.** A box set to [bleed](../../glossary.md#bleed) deeper in an
[inset](../../glossary.md#inset) than its own children reaches the inset's edges when every box
between it and the inset is one full-width column:

- a stack (`sl-stack`), padded or not: the box crosses the stack's padding, and the stack's other
  content keeps it;
- a layout that has [collapsed](../../glossary.md#collapse) to one column (Columns, a split, a grid,
  a cluster), while it's collapsed; side by side, the box stays in its column;
- a document, wherever it's shown.

Anything else between stops it, and the box stays where it would be without `sl-bleed`: a plain
box, a raised box that isn't an inset (a card), a centred column (`sl-center`), a layout aligned
sideways (`sl-align-x-*`), a [scroll area](../../glossary.md#scroll-area), and a box that bleeds
itself. So does an inset that can't be a [container](../../glossary.md#container) (responsive.md, "Which box is the
container").

A box that bleeds this way carries the [inset line](../../glossary.md#inset-line) as a
[direct child](../../glossary.md#direct-child) does: a bar's content
(`sl-inset-line`) and a [full-bleed box](../../glossary.md#full-bleed-box)'s (`sl-bleed sl-inset`)
land on the inset's line, not on a padded stack's. A picture in a two-column section that reaches
the screen's edges once the section [collapses](../../glossary.md#collapse) on a phone:

```html
<div class="sl-inset">
	<div class="sl-columns sl-collapse-sm">
		<img class="sl-bleed" src="hills.jpg" alt="Hills at dawn" width="1600" height="900" />
		<!-- in its column side by side; edge to edge once collapsed -->
		<p>Beside it</p>
	</div>
</div>
```

**A document in an inset.** Whatever shows a document decides whether it sits in an
[inset](../../glossary.md#inset); the app shows every page in one. In one, the document's own [blocks](../../glossary.md#block) count as the inset's children:

- They sit on its [inset line](../../glossary.md#inset-line), and one set to
  [bleed](../../glossary.md#bleed) reaches its edges.
- A [full-bleed box](../../glossary.md#full-bleed-box) or bar keeps its content on the inset line, as
  in the table above.

Outside an inset, a document has no margins of its own, so it can be shown anywhere.

**Rules**

- **Margins come only from an inset.** A plain [inset](../../glossary.md#inset) reads the page
  margin; a raised box that is an inset sets its own padding as the margin, for itself and what's
  inside it. Outside an `sl-inset`, `sl-bleed` does nothing.
- `sl-inset` arranges its children, so it takes no other arrangement (layout.md, "Layout
  primitives", "One arrangement per box").
- **Direct children, or through one full-width column.** `sl-bleed` works on a
  [direct child](../../glossary.md#direct-child) of an [inset](../../glossary.md#inset), and a box
  can [bleed](../../glossary.md#bleed) from deeper in when every box between is one full-width
  column ("Bleeding from inside a column"); either reaches that inset's edges. A document's own [blocks](../../glossary.md#block)
  count as the inset's children.
- **A centred column doesn't bleed.** A reading column that spans edge to edge has no clear
  meaning. For a [full-bleed box](../../glossary.md#full-bleed-box) holding a centred column, set a box
  to [bleed](../../glossary.md#bleed) and put the column in it.
- **Mark the edges a box touches.** Nothing marks a
  [full-bleed box](../../glossary.md#full-bleed-box) as touching the screen's edges for you: write
  `sf-is-edge-left sf-is-edge-right` on it (context-and-states.md, "Context classes"). Mark only
  the edges it always touches: its sides, not the top or bottom, which a box that scrolls with the
  page touches only now and then. A box that reaches the edges only once its layout has collapsed
  doesn't always touch them either, so it isn't written there; code that measures it can add
  them while it does.
  `sf-is-edge-*` only says a box touches the screen's edge; the [theme](../../glossary.md#theme)
  decides the look. It adds no spacing.

## For theme and component authors

**Theme authors: the page margin and page width are lengths**, not percentages, in any
[theme](../../glossary.md#theme). Both go into an [inset](../../glossary.md#inset)'s grid tracks and
into padding, and the two resolve a percentage against different widths. `clamp()` and `vw` are
fine.
