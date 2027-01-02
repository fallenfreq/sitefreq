---
kind: spec
for: [theme, component, maintainers]
---

# Themes

A [theme](../../glossary.md#theme) is a set of [token](../../glossary.md#token) values, plus its own
rules for classes where it needs them. It's turned on by its
[theme class](../../glossary.md#theme-class) ("Turning a theme on").

```css
/* token values: no cascade layer needed, as each custom property cascades on its own; the app
   writes them so they're worked out again wherever a theme starts ("Turning a theme on") */
.theme-editorial {
	--sf-primary: 30 64 175;
	--sf-fg_on_primary: 248 250 252;
	--sf-primary_ink: var(--sf-primary);
}

/* its own rules for classes: they must go in the class's cascade layer, scoped to the theme and
   stopping at the root theme's class (here .theme-base) */
@layer sf-bundle {
	@scope (.theme-editorial) to (.theme-base) {
		.sf-depth-1 {
			box-shadow: none;
			border-left-width: var(--sf-stroke-3);
			border-left-style: solid;
			border-left-color: rgb(var(--sf-primary_ink));
		}
	}
}
```

A theme sets only what it changes; anything it doesn't set comes from the theme underneath it,
and in the end from the [root theme](../../glossary.md#root-theme), which is always active.

Where a theme is stored, and how its CSS is made, are up to the app.

## Turning a theme on

A [theme](../../glossary.md#theme) is turned on by its
[theme class](../../glossary.md#theme-class): the element wearing it, and everything inside, take
the theme. On `<html>` it themes the whole site, the app's own screens and the editor included, as
they wear the `sf-` classes and HTML elements a page does: a theme's rule for `h2.sf` reaches an
`h2.sf` there too. To give one section another theme, put the class on that section, and the theme
reaches only that section:

```html
<section class="theme-editorial">…</section>
```

The element wearing a theme class starts as a page in that theme: its text colour, background and
type are the theme's for the page, and whatever the theme works out from
[tokens](../../glossary.md#token) is worked out there from the theme's. That holds for an element
inside a box too: it paints the theme's page background over the box's, and what the box gives the
elements inside it doesn't follow the theme. To theme a box, put the class on the box itself.

The [root theme](../../glossary.md#root-theme) applies to the whole page without its class, and has
a theme class too.

## Themes stack, as dark mode does

Themes stack: a theme's class on an element inside another theme's takes what it sets, and the
rest from the theme around it. A dark version of a theme is a theme of its own that sets only what
dark changes, its class on an element inside the one wearing the theme it darkens. Give each theme
class its own element: two on one element are ordered by the stylesheet, not by the page.

The [root theme](../../glossary.md#root-theme)'s class starts afresh: inside it, the page looks as
it would with no other theme on, and themes inside it stack on it as usual.

A dark mode switch is a component like any other (docs/design-system/components/README.md,
"Writing a component block"). It adds and removes the dark theme's class, as any theme is turned on.

## What a theme may write

A [theme](../../glossary.md#theme) decides how the `sf-` classes look. It gives values through
[tokens](../../glossary.md#token), such as each [scale step](../../glossary.md#scale-step) of a
[range token](../../glossary.md#range-token) (how much room `--sf-spacing-xl` is). Where a look
needs different CSS properties, not just different values, it writes its own rule for the class
(naming.md, "The vocabulary is the contract; the CSS properties a class sets are the theme's
choice"). It uses only the spec's tokens, with no token of its own in between for one class.

Its own rule for a class goes inside the class's `@layer` block, as the
[root theme](../../glossary.md#root-theme)'s rules do, scoped to the theme (cascade-layers.md):

```css
@layer sf-bundle {
	/* a root theme's rule: its values from tokens, for the whole page and inside its class */
	@scope (:root, .theme-base) {
		.sf-depth-1 {
			background-color: rgb(var(--sf-surface-0));
			box-shadow: var(--sf-shadow-md);
			border-top-left-radius: var(--sf-radius-2);
			border-top-right-radius: var(--sf-radius-2);
			border-bottom-right-radius: var(--sf-radius-2);
			border-bottom-left-radius: var(--sf-radius-2);
		}
	}

	/* another theme's own rule: in the same layer; where themes nest, the nearest one wins, and
	   none reaches inside the root theme's class */
	@scope (.theme-editorial) to (.theme-base) {
		.sf-depth-1 {
			box-shadow: none;
			border-left-width: var(--sf-stroke-3);
			border-left-style: solid;
			border-left-color: rgb(var(--sf-primary_ink));
		}
	}
}
```

A theme's rules set looks, never layout (layout.md, "Theme contract"). The line between them is
the page's flow: a theme never moves boxes around the page or arranges the
[blocks](../../glossary.md#block) an author put in a box, but how a box's own content sits inside
it is a look. So where a theme may set a property depends on the box its rule styles:

- **On any rule:** looks, such as colours, backgrounds, borders, a box's own padding, corners,
  shadows, type, and how lines of text sit in a box (`text-align`). Aligning text moves no box; an
  author's alignment classes move boxes.
- **Also on a box that holds no blocks:** what arranges and sizes its own content (`display`,
  alignment, width and height), such as centring an avatar's initials or sizing a
  [badge](../../glossary.md#badge). Whether a box can hold blocks comes from what the editor allows.
  An [element marker](../../glossary.md#element-marker)'s meaning says it (a badge is "a mark with
  nothing in it"). An element holds what the editor lets it hold: a paragraph or heading holds text,
  and a list item holds blocks. An element that only components use holds what HTML allows: a button
  holds only text.
- **Only on its own `::before` and `::after`:** what places a box (`position` and its sides,
  `margin`, `z-index`). A decoration belongs to the theme and isn't an author's block.

A theme never sets behaviour either, such as what a touch does or whether text can be selected.

A theme is written in standard CSS, with no browser-prefixed or non-standard property, and sets
longhands only, wherever browsers have them (`border-left-color`, not `border-left`; no browser
splits `box-shadow`). Several rules meet on one element, from its classes and from themes that
stack, and a shorthand resets every longhand it covers: a variant's `background` would wipe the
`background-image` a depth's rule set.

## What a rule styles

A [theme](../../glossary.md#theme)'s rule styles elements wearing one or more
[vocabulary](../../glossary.md#vocabulary) classes (`.sf-loudness-3.sf-on-selected`). It may name
the element too, if it's one of those below (`button.sf`, `span.sf-loudness-3`). It says where an
element is only by other elements' vocabulary classes (`.sf-depth-1 th.sf`), never by its
neighbours (`h2 + p`) or its place among them (`tr:last-child td.sf`), and favours the element's
own classes where it can (changing-the-vocabulary.md, "Rules combine on one element, where they
can").

Why: a theme and a page meet only through the vocabulary, so a theme's look doesn't depend on how
an author arranges their content.

A rule may style one of these pseudo-elements in place of the element, the element's own
decorations or a field's hint text (`.sf-field::placeholder`):

<!-- begin name list: PSEUDO_ELEMENTS_WITH_A_THEME_LOOK -->

`before`, `after`, `placeholder`

<!-- end name list -->

A rule shows a state only through a [state class](../../glossary.md#state-class), which brings the
browser's state with it (`.sf-on-hover:hover`). It never names a browser state itself, except
keyboard focus (`:focus-visible`), which has no class (context-and-states.md, "Which states an
element shows"); such a rule goes in `sf-state` (cascade-layers.md, "A rule naming several
classes").

A rule may also name a state class for a browser state (context-and-states.md, "State classes")
without its state: written `.sf-on-hover`, it applies to an element wearing the class whether or not
the state does. A fade into and out of a state's look goes in such a rule.

Why: an element takes its transition from the state it's going into, so a transition set only with
the state fades into it and not back out.

A theme's rule never styles an element wearing no vocabulary class (`h2`).

Its selectors may name `sl-` classes, to style a [pinned](../../glossary.md#pinned) element or a
[scroll area](../../glossary.md#scroll-area).

A theme can style HTML's elements too, and is meant to: where an element already says both what it
is and what to style (`<button>`, `<table>`, `<input>`), the theme's rule names the element wearing
`sf`, with an [element selector](../../glossary.md#element-selector) and `sf` (`button.sf`). An
element without `sf` keeps the reset's look. An element and classes make
a [compound selector](../../glossary.md#compound-selector) just as classes do together:
`button.sf-variant-danger` is a button whose intent is danger, in the same way as
`.sf-depth-1.sf-variant-featured`. A rule for an element wearing `sf` (`table.sf`) goes in the
`sf-element` [cascade layer](../../glossary.md#cascade-layer), below `sf-bundle`, so any other class
on the element wins over it. A rule that names classes too goes in the layer of its highest class,
and one for keyboard focus in `sf-state` (cascade-layers.md, "A rule naming several classes").

The elements a rule may name:

<!-- begin name list: ELEMENTS_WITH_A_THEME_LOOK GENERIC_BOXES -->

`a`, `button`, `fieldset`, `form`, `input`, `label`, `legend`, `output`, `progress`, `select`,
`textarea`, `article`, `aside`, `footer`, `header`, `main`, `nav`, `section`, `details`, `dialog`,
`summary`, `caption`, `table`, `tbody`, `td`, `tfoot`, `th`, `thead`, `tr`, `dd`, `dl`, `dt`, `li`,
`menu`, `ol`, `ul`, `audio`, `canvas`, `figcaption`, `figure`, `img`, `picture`, `video`,
`blockquote`, `code`, `h1`, `h2`, `h3`, `h4`, `h5`, `h6`, `hr`, `kbd`, `p`, `pre`, `abbr`, `b`,
`cite`, `del`, `dfn`, `em`, `i`, `ins`, `mark`, `q`, `s`, `small`, `strong`, `sub`, `sup`, `time`,
`u`, `div`, `span`

<!-- end name list -->

## Rules are written for the page's HTML

[Theme](../../glossary.md#theme) rules and the [fixed CSS](../../glossary.md#fixed-css) of `sl-`
classes are written as if a [block](../../glossary.md#block)'s child blocks were its
[direct children](../../glossary.md#direct-child), as the page's HTML has them
(`.sl-scroll-frame:has(> .sl-scroll-x)`, `.sl-inset > .sl-bleed`). Where what's drawn differs from
that HTML, each rule is rewritten as the stylesheet is made, so it still reaches the blocks it
means:

- **A component block's child blocks** sit in its content box, not directly in the block's own box
  (docs/design-system/components/README.md, "A component block's two boxes"). A rule reaches them
  there as if they were the block's [direct children](../../glossary.md#direct-child).
- **"After any block" means after a shown block.** In the
  [fixed CSS](../../glossary.md#fixed-css), a [sibling combinator](../../glossary.md#combinator)
  from any [block](../../glossary.md#block) to a later one (`* + X`, `* ~ X`) is also written once
  for each range of widths that the [breakpoints](../../glossary.md#breakpoint) mark out, after a
  block shown in that range, so a block hidden at this width isn't counted (responsive.md). A
  [placed box](../../glossary.md#placed-box) (`sl-over`) isn't counted either, before or after.

A rewritten rule keeps the [specificity](../../glossary.md#specificity) it was written with.

**What the fixed CSS can't use:** a `:has()` inside another `:has()` (the browser would drop the
whole rule), a `:has()` or a child or sibling [combinator](../../glossary.md#combinator) inside
`:not()`, `:is()` or `:where()`, a sibling combinator at the start of a `:has()`, and a selector
that already names a [component block](../../glossary.md#component-block)'s two boxes by their
attributes (`data-node-view-wrapper`, `data-node-view-content`). [Fixed
CSS](../../glossary.md#fixed-css) like that throws an error as soon as the code loads.

## Parts the app reads

Three `--sfx-` [parts](../../glossary.md#part) are read by the app's own CSS, the same under every
[root theme](../../glossary.md#root-theme), so a root theme that draws what they describe sets them.
Each is registered as not inherited, so a box's part doesn't reach the boxes inside it.

| Part               | Says                                                                                         | Read by                                                                               | Unset           |
| ------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------- |
| `--sfx-line-width` | how wide the line round an element is                                                        | [high contrast](../../glossary.md#high-contrast)'s focus ring, drawn outside the line | `--sf-stroke-2` |
| `--sfx-line-gap`   | the gap between that line and the element                                                    | the same ring; a swatch's focus outline in high contrast                              | no gap          |
| `--sfx-ring-alpha` | the focus ring's [alpha](../../glossary.md#alpha): 0 for a look that shows focus another way | the default focus outline                                                             | full            |

The [fixed CSS](../../glossary.md#fixed-css) also places two lines: between the children of
`sf-divide-x` and `sf-divide-y`, and under every row of a table wearing `sf` but its last, the
header row's included. Any theme draws them, through the divider, `--sf-divider`: a line as
`border` writes it, its width, style and colour (`1px solid rgb(var(--sf-border_color))`). The
divider passes down, so the nearest box that sets it wins: on the list or table for all its lines,
on a box around it (a menu), or on one child (the line under a header row). Where nothing sets it,
no line is drawn.

## Parts a theme reads

One `--sfx-` [part](../../glossary.md#part) is set by the [fixed CSS](../../glossary.md#fixed-css)
for a theme to read, on the element it describes only (not inherited).

| Part               | Says                                                                                                    | Set on                                                                            | Unset  |
| ------------------ | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------ |
| `--sfx-gap-beside` | how wide the gap beside a [pinned](../../glossary.md#pinned) element is, on the side facing the content | a pinned child of a layout with a gap along the way it's pinned (scroll-areas.md) | no gap |

## Writing a theme's CSS

Theme authors: most of a [theme](../../glossary.md#theme) is [token](../../glossary.md#token)
values, and a rule of its own comes only where a value isn't enough. These steps cover the usual
changes, each citing the rule it follows.

1. **Put token values on the theme class.** Each [token](../../glossary.md#token) your theme
   changes goes on its [theme class](../../glossary.md#theme-class), outside any
   [cascade layer](../../glossary.md#cascade-layer) (cascade-layers.md). Any of the spec's tokens
   can be set, and no other (tokens.md lists every one). Whatever you leave out keeps the
   [root theme](../../glossary.md#root-theme)'s value. A token's value reaches everything that
   reads it, not only the box you have in mind (naming.md, "Naming convention").
2. **A brand colour and its ink.** The brand colour has shades, `--sf-primary-*`, and a
   [fill](../../glossary.md#fill), `--sf-primary`, which a box in it is painted with. When you
   change the fill, set the text on it, `--sf-fg_on_primary`, to match, and its
   [ink](../../glossary.md#ink), `--sf-primary_ink`, for lines and marks, unless the ink is the
   fill itself (colour.md, "Fill and ink"). A colour's value is its red, green and blue, with no
   `rgb()` (colour.md, "Colours and alpha"). The other
   [colour roles](../../glossary.md#colour-role) work the same way. Links, current, selected and
   featured things are drawn in the accent, which follows the brand until you set it: to keep them
   apart from a changed brand, set the accent's fill, text and ink too (colour.md, "The brand and
   the accent").
3. **A card's looks.** A card is a box at [depth](../../glossary.md#depth) 1 (boxes.md, "Depth"). To
   keep its look and change its values, set the [tokens](../../glossary.md#token) it's drawn from.
   To draw it another way, such as with a border where the
   [root theme](../../glossary.md#root-theme) has a shadow, write your own rule for `sf-depth-1`,
   in `sf-bundle` and scoped to your theme (cascade-layers.md). In that rule:
    - take every value from a token, and a colour's [alpha](../../glossary.md#alpha) from an
      `--sf-alpha-*` step (colour.md, "An alpha is set where its colour is used");
    - pad through `--sf-padding`, never a fixed value
      (boxes.md, "Padding goes through --sf-padding"), and if you change a depth's padding,
      restyle the sizes too, or `sf-size-*` stops changing it (cascade-layers.md, "Ties within a
      layer");
    - expect the root theme's [compound selectors](../../glossary.md#compound-selector) for a
      depth, such as a [loud](../../glossary.md#loudness) card's, to keep winning over your rule
      (cascade-layers.md, "Ties within a layer").
4. **Spacing.** Set the spacing range's steps, `--sf-spacing-*` (spacing.md), and the page's margin
   and width, `--sf-spacing_page` and `--sf-width_page` (side-margins.md, "How wide the margins
   are"). They are sizes only: what each layout does stays the same under every theme (layout.md,
   "Theme contract").
5. **Corners, lines and shadows.** Set how rounded corners are (`--sf-radius-*`), how thick lines
   are (`--sf-stroke-*`), and the shadows (`--sf-shadow-*`), each a whole shadow with its colour. A
   shadow's colour can read the shadow colour (`--sf-shadow`) and strength (`--sf-shadow-opacity`)
   [tokens](../../glossary.md#token), so setting those changes every shadow that reads them
   (corners-lines-shadows.md). To give one class another step, write your own rule for it, as in
   step 3.
6. **High contrast.** Nothing to set: the app's [fixed CSS](../../glossary.md#fixed-css) covers it,
   the same for every theme. Fills, tints and shadows go there, so anything your theme draws on a
   swatch that must still show is a border or outline (the next section).
7. **The root theme's parts.** A theme also follows the [parts](../../glossary.md#part) of the
   [root theme](../../glossary.md#root-theme) under it, where it has them, as ours does
   (docs/design-system/themes/root-theme/README.md, "A theme built on ours").

A small theme that follows steps 1 to 5:

```css
/* 1: token values on the theme class, outside any cascade layer */
.theme-editorial {
	/* 2: the brand's fill, the text on it, and its ink, here the fill itself */
	--sf-primary: 30 64 175;
	--sf-fg_on_primary: 248 250 252;
	--sf-primary_ink: var(--sf-primary);

	/* 4: spacing, and the page's margin and width */
	--sf-spacing-md: 1.2rem;
	--sf-spacing_page: 2rem;
	--sf-width_page: 64rem;

	/* 5: corners, lines and shadows */
	--sf-radius-2: 3px;
	--sf-stroke-3: 5px;
	--sf-shadow-opacity: 0.08;
}

/* 3: a card drawn another way, in sf-bundle and scoped to the theme */
@layer sf-bundle {
	@scope (.theme-editorial) to (.theme-base) {
		.sf-depth-1 {
			box-shadow: none;
			border-left-width: var(--sf-stroke-3);
			border-left-style: solid;
			border-left-color: rgb(var(--sf-primary_ink));
			background-color: rgb(var(--sf-primary) / var(--sf-alpha-1));
			padding-top: var(--sf-padding);
			padding-right: var(--sf-padding);
			padding-bottom: var(--sf-padding);
			padding-left: var(--sf-padding);
		}
	}
}
```

## High contrast

In [high contrast](../../glossary.md#high-contrast) (Windows' forced colours) the browser swaps
every colour for the person's own and keeps only lines and text: [fills](../../glossary.md#fill),
tints and shadows go. The colours are the person's, so a [theme](../../glossary.md#theme) has
nothing to say there: the app's [fixed CSS](../../glossary.md#fixed-css) has rules for it, the same
for every theme, in the last [cascade layer](../../glossary.md#cascade-layer) (`high-contrast`),
based on what the classes mean:

- `sf-on-current` and `sf-on-selected` take the person's selection colours, as the system's own
  lists and tabs show them: the fill in `Highlight`, and everything the browser would draw in the
  text colour (text, icons, borders, lines), on the element and everything inside it, in
  `HighlightText`. Shadows and tints go; the border goes transparent, so the fill reaches the
  edge. The browser leaves these elements alone (`forced-color-adjust: none`), as it would draw a
  [backplate](../../glossary.md#backplate) in the background colour behind the text, hiding it on
  the fill, so these rules do its job instead. Focus shows as the outline in the text colour,
  outside the fill; on an element with a line round it (`sf-is-error`, `sf-is-warning`,
  `sf-on-targeted`), which lies over the fill, focus is a ring outside the line.
- `sf-thumb` is drawn in the text colour (`CanvasText`). When it's
  [current](../../glossary.md#current) (a switch that is on), it sits on the selection fill, so it
  takes the selection colours the other way round, its icon in `Highlight`: a switch that is on
  looks different from one that is off, and its icon shows.
- An `sf-content-frame` with focus inside it shows a ring in the text colour, as it stands for what's
  in it. With a line round it (`sf-is-error`, `sf-is-warning`, `sf-on-targeted`), only the line shows.
- What's in an `sf-track`, its filled part, is drawn in the text colour too, so how full it is shows.
- `sf-swatch` keeps its colour, as the colour is its content. Its border and focus outline take
  the text colour; its focus outline keeps its [outline offset](../../glossary.md#outline-offset)
  (`--sfx-line-gap`) and has no ring, and the hover outline isn't drawn. What a theme draws on a
  swatch (`::before`, `::after`, its children) takes the person's colours, so anything meant to
  show there is drawn with a border or outline, not a shadow.

Elsewhere keyboard focus needs no rule: outlines are kept, and Chrome draws a focused element's
outline in the person's highlight colour, so focus still shows on an element whose outline is its
line. Nothing else gets a rule there, as on most sites: hover, pressing, dragging, tints,
`sf-on-ancestor`.
