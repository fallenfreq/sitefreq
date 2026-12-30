# Glossary

The words the docs use that a reader might not know, each defined once, for everyone who uses the
docs: from a page builder reading class names in the Attributes panel to a theme author. A page
links a word's first use in each section here.

<!-- begin glossary -->

## The system's words

### Accent

The colour of what is acted on or picked out: links, what a person has picked (current, selected)
and what the site promotes (featured), beside the brand, which says whose site it is. The theme
draws those in it; unset, it's the brand. Primer's, Apple's and Radix's name.

More: [design-system/essentials/colour.md, "The brand and the
accent"](design-system/essentials/colour.md). See also: [Colour role](#colour-role).

### Alpha

`--sf-alpha-*`: How strongly one colour shows, so a tint or a faint line can be drawn in it.

More: [design-system/essentials/colour.md, "Colours and alpha"](design-system/essentials/colour.md).
See also: [Opacity](#opacity).

### Badge

`sf-badge`: A mark with nothing in it, saying there's something to look at; a count is a counter.

See also: [Counter](#counter).

### Base style

The look a theme gives an element wearing `sf`, before any other class: a button's, a field's.
Classes on the element build on it.

More: [design-system/components/element-markers.md, "Element
markers"](design-system/components/element-markers.md).

### Bleed

`sl-bleed`: Reaches across its inset's side margins to its edges.

More: [design-system/essentials/side-margins.md, "Side margins and full-width
boxes"](design-system/essentials/side-margins.md).

### Block

One piece of a page: a paragraph, a heading, a picture, a card.

### Breakpoint

One of the site's widths (xs, sm, md) at which a layout stacks its items, or an element hides or
shows. They're the same under every theme.

More: [design-system/essentials/responsive.md, "Responsive
layouts"](design-system/essentials/responsive.md).

### Bundle

A class that sets several looks together for one meaning, such as a depth or a heading's prominence.
Which CSS properties it sets is the theme's choice.

More: [design-system/essentials/boxes.md, "Depth, loudness, size and
variants"](design-system/essentials/boxes.md).

### Collapse

A layout stacking its items into one column when its space is at or below a breakpoint.

More: [design-system/essentials/responsive.md, "Responsive
layouts"](design-system/essentials/responsive.md).

### Colour role

A colour with a meaning: primary (the brand), danger, warning, success or info. A class names the
role, and the theme picks its colour. Material's name.

More: [design-system/essentials/boxes.md, "Variants"](design-system/essentials/boxes.md).

### Component block

A block drawn by a component, such as a Card or Columns, rather than a plain HTML element. It's two
boxes: its own, and one inside that its blocks go in.

More: [design-system/components/README.md, "Components"](design-system/components/README.md).

### Context class

A class saying what situation an element is in, such as touching the screen's edge or loading
(`sf-is-*`). Code adds it while it's true, or the author writes it where it's a plain fact.

More: [design-system/essentials/context-and-states.md, "Context
classes"](design-system/essentials/context-and-states.md). See also: [State class](#state-class).

### Counter

`sf-counter`: A short label, for reading only, holding a count.

See also: [Badge](#badge).

### Current

`sf-on-current`: The one that's on right now.

See also: [Selected](#selected), [Targeted](#targeted).

### Depth

How far above the page a box seems, from 0 (flat on the page) to 3 (above everything, like a modal).
The theme shows it its own way: by shade, shadow or edge. Material calls it elevation.

More: [design-system/essentials/boxes.md, "Depth"](design-system/essentials/boxes.md).

### Element marker

A class naming a kind of thing HTML has no element for, such as a chip or a tag, so a theme can
style it as it styles a button.

More: [design-system/components/element-markers.md, "Element
markers"](design-system/components/element-markers.md).

### Fill

The colour a coloured box is painted with, such as a loud button, a tint or an avatar. It stays
bright, so a thin line in it may not show: that's the ink's job.

More: [design-system/essentials/colour.md, "Fill and ink"](design-system/essentials/colour.md). See
also: [Ink](#ink).

### Fixed CSS

The system's own CSS, the same under every theme: what the layout classes do, high contrast's rules,
the reset. A theme can't change it.

More: [design-system/essentials/layout.md, "Theme contract"](design-system/essentials/layout.md).

### Flow container

A box whose blocks get the theme's space between them, such as the page, a quote or a list item. A
box with a layout that spaces its items with a gap spaces its blocks by that gap instead. After Andy
Bell's flow utility.

More: [design-system/essentials/page-format.md, "Space between
blocks"](design-system/essentials/page-format.md).

### Full-bleed box

A box running to both sides of the screen, such as a coloured section across a page.

More: [design-system/essentials/side-margins.md, "Side margins and full-width
boxes"](design-system/essentials/side-margins.md).

### Ink

A colour's version for lines and marks on the page, such as the line round a field, a tick or a
coloured icon. It stands out from the page enough to be seen (3:1, WCAG 1.4.11).

More: [design-system/essentials/colour.md, "Fill and ink"](design-system/essentials/colour.md). See
also: [Fill](#fill).

### Inline node

A `<span>` the editor keeps as an element of its own, with an id or a class, rather than as styled
text. ProseMirror's name.

More: [design-system/essentials/page-format.md, "Text
styles"](design-system/essentials/page-format.md).

### Inset

`sl-inset`: Places its blocks one above another inside side margins; its content starts on the
margins' inner edge (the inset line).

More: [design-system/essentials/side-margins.md, "Side margins and full-width
boxes"](design-system/essentials/side-margins.md).

### Inset line

Where an inset's content starts: the inner edge of its side margins. `sl-inset-line` puts a box's
content back on it.

More: [design-system/essentials/side-margins.md, "Side margins and full-width
boxes"](design-system/essentials/side-margins.md).

### Layout channel

A custom property a spacing class sets for a layout to read: `sf-gap-md` sets the gap that
`sl-stack` spaces its blocks by. It applies to the element wearing the class only, never to what's
inside it.

More: [design-system/essentials/spacing.md, "Layout channels"](design-system/essentials/spacing.md).

### Loudness

How much attention a block asks for, from 1 (quiet, like a footnote) to 3 (loud, like a screen's
main action), the same on every page. The theme decides how each level looks. Material calls it
emphasis.

More: [design-system/essentials/boxes.md, "Loudness"](design-system/essentials/boxes.md).

### Measure

The longest a line of text gets in a reading column, 65 characters' width unless set: the
typographer's word for a line's length.

More: [design-system/essentials/layout.md, "Layout primitives"](design-system/essentials/layout.md).

### Opacity

`--sf-opacity-*`: How see-through a whole element is, its text and pictures included.

See also: [Alpha](#alpha).

### Overhang

How far a floating badge or counter sticks out past the corner of the box it's on. The theme sets
it.

More: [design-system/essentials/placing-over.md, "Placing a box over
another"](design-system/essentials/placing-over.md).

### Overlay

`sf-is-overlay`: It floats over other content.

### Pair property

The custom property through which two classes make one colour together: `sf-bg-primary-5` picks the
colour, and `sf-bg-alpha-3` how strongly it shows.

More: [design-system/essentials/colour.md, "Pair properties"](design-system/essentials/colour.md).

### Pinned

Kept at its scroll area's edge while content scrolls under it (`sl-pin-*`), like a table's header
row.

More: [design-system/essentials/scroll-areas.md, "Scrolling and pinned
bars"](design-system/essentials/scroll-areas.md). See also: [Stuck](#stuck).

### Placed box

A box set over another with `sl-over`, such as a badge on a card's corner. It isn't spaced or
counted as a block.

More: [design-system/essentials/placing-over.md, "Placing a box over
another"](design-system/essentials/placing-over.md).

### Problem

Something on a page a validator rule finds wrong. Where it's shown, the theme draws it
(`sf-is-error`). ESLint's name for a rule of this kind.

More: [design-system/reference/validator-rules.md, "Validator
rules"](design-system/reference/validator-rules.md). See also: [Suggestion](#suggestion).

### Range token

A token that comes as a fixed set of scale steps, such as text sizes from xs to 9xl. The steps are
the same in every theme; a theme sets each one's value. Its name ends in its step after a hyphen
(`--sf-text-xl`).

More: [design-system/essentials/naming.md, "How classes and tokens are
named"](design-system/essentials/naming.md).

### Root theme

The theme always active under every other, so whatever a theme doesn't set keeps its value.

More: [design-system/themes/root-theme/README.md, "Our root
theme"](design-system/themes/root-theme/README.md).

### Scale step

One value in an ordered set of names or numbers: a range token's (xs, sm, md; 1 to 9) or a class
family's (`sf-depth-0` to `sf-depth-3`).

More: [design-system/essentials/naming.md, "Naming convention"](design-system/essentials/naming.md).

### Scroll area

A box whose content scrolls inside it, sideways or up and down (`sl-scroll-x`, `sl-scroll-y`).

More: [design-system/essentials/scroll-areas.md, "Scrolling and pinned
bars"](design-system/essentials/scroll-areas.md).

### Selected

`sf-on-selected`: The option a setting is set to, out of several; not things gathered to act on
(that's targeted).

See also: [Targeted](#targeted), [Current](#current).

### Semantic token

A single token with a meaning in its name, such as the colour text is drawn in or the page's width.
Its name joins words with underscores (`--sf-fg_primary`), but for `--sf-shadow-opacity`.

More: [design-system/essentials/naming.md, "How classes and tokens are
named"](design-system/essentials/naming.md).

### State class

A class saying how a person can use an element or is using it, such as hovering, pressing or having
it selected (`sf-on-*`). It shows over a context class.

More: [design-system/essentials/context-and-states.md, "State
classes"](design-system/essentials/context-and-states.md). See also: [Context
class](#context-class).

### Stuck

Pinned and at the edge right now, with content passing under it (`sf-is-sticky`): CSS's own word for
it.

More: [design-system/essentials/context-and-states.md, "Context
classes"](design-system/essentials/context-and-states.md). See also: [Pinned](#pinned).

### Suggestion

Something on a page a validator rule suggests changing, though it isn't wrong. Where it's shown, the
theme draws it (`sf-is-warning`). ESLint's name for a rule of this kind.

More: [design-system/reference/validator-rules.md, "Validator
rules"](design-system/reference/validator-rules.md). See also: [Problem](#problem).

### Surface

A box with a depth, such as the page, a card or a toolbar, and the neutral shades such boxes are
painted from (`--sf-surface-*`). Material's name.

More: [design-system/essentials/boxes.md, "Depth"](design-system/essentials/boxes.md).

### Targeted

`sf-on-targeted`: Picked out as a whole for the next action to apply to; not a cursor or highlighted
text inside it.

See also: [Selected](#selected), [Current](#current).

### Text style

One of the looks text can take from the theme: its colour, font, size, line height or letter
spacing, written on a span.

More: [design-system/essentials/page-format.md, "Text
styles"](design-system/essentials/page-format.md).

### Theme

Token values and rules that decide how the classes look. A theme sets only what it changes.

More: [design-system/themes/README.md, "Themes"](design-system/themes/README.md).

### Theme class

The class that turns a theme on for its element and everything inside, usually on `<html>`
(`.theme-editorial`).

More: [design-system/themes/README.md, "Turning a theme on"](design-system/themes/README.md).

### Token

A named value a theme sets, such as a colour or a size, which classes read instead of a fixed value.
Change the token and everything using it changes. In CSS it's a custom property whose name starts
`--sf-`.

More: [design-system/essentials/naming.md, "How classes and tokens are
named"](design-system/essentials/naming.md).

### Variant

A class saying what role an element plays (danger, featured, success), which the theme shows in its
own way; never a way to make something louder.

More: [design-system/essentials/boxes.md, "Variants"](design-system/essentials/boxes.md).

### Vocabulary

The classes the system knows, which pages, themes and components all use. It stays small: a class
joins only if its meaning holds under any theme.

More: [design-system/changing-the-vocabulary.md, "Vocabulary
governance"](design-system/changing-the-vocabulary.md).

## CSS's words

### Aspect ratio

A box's width to its height, such as 16:9 for a video (`sl-aspect-*`).

More: [design-system/essentials/layout.md, "A picture's space before it
loads"](design-system/essentials/layout.md).

### Backplate

A block of background colour the browser puts behind text in high contrast, so the text can be read.

More: [design-system/themes/README.md, "High contrast"](design-system/themes/README.md).

### Cascade layer

A named tier of CSS rules: a rule in a later tier wins over one in an earlier tier, however exact
the earlier one is. The system's tiers run from the reset up to high contrast.

More: [design-system/components/cascade-layers.md, "Cascade
layers"](design-system/components/cascade-layers.md); [MDN,
"@layer"](https://developer.mozilla.org/en-US/docs/Web/CSS/@layer).

### Combinator

The sign in a selector that says how two elements are related: `>` a child, `+` the next sibling,
`~` any later sibling.

More: [MDN,
"Combinators"](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics/Combinators).

### Compound selector

The part of a theme's rule that picks out an element having all of several things at once, such as
"a card that is also featured". It's more specific than a rule for a card, or for anything featured,
so where they disagree it wins. CSS writes it `.sf-depth-1.sf-variant-featured`.

More: [MDN, "Selector
structure"](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_selectors/Selector_structure).

### Container

A box that what's inside it can ask about its width, so a layout stacks when its own space is
narrow, not the screen. Only some boxes are containers here.

More: [design-system/essentials/responsive.md, "Which box is the
container"](design-system/essentials/responsive.md); [MDN, "CSS container
queries"](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries).

### Container query

A CSS rule that applies by a container's width rather than the screen's (`@container`).

More: [design-system/essentials/responsive.md, "Responsive
layouts"](design-system/essentials/responsive.md).

### Custom property

A named value CSS rules share, written `--name: value` and read with `var(--name)`. Tokens, layout
channels and pair properties are all custom properties.

More: [design-system/essentials/naming.md, "For theme and component
authors"](design-system/essentials/naming.md); [MDN, "Using CSS custom
properties"](https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties).

### Direct child

An element straight inside another, with nothing between.

### display: contents

Makes a box draw nothing of its own, so what's inside it is laid out as if the box weren't there. A
layout block's inner box uses it, so its blocks are the layout's own items.

More: [design-system/components/README.md, "A layout's content box draws
nothing"](design-system/components/README.md); [MDN,
"display"](https://developer.mozilla.org/en-US/docs/Web/CSS/display).

### Element selector

The part of a rule that names an element by its tag, such as `button` or `table`, so it styles every
one. CSS calls it a type selector.

More: [MDN, "Type selectors"](https://developer.mozilla.org/en-US/docs/Web/CSS/Type_selectors).

### Fit

How a picture sits in its box: cropped to cover it, whole inside it, stretched to it, or at its own
size (`sl-object-*`; CSS's `object-fit`).

More: [design-system/essentials/layout.md, "A picture's space before it
loads"](design-system/essentials/layout.md).

### High contrast

A setting (on Windows) that swaps every colour for the person's own and drops fills and shadows. CSS
calls it forced colours.

More: [design-system/themes/README.md, "High contrast"](design-system/themes/README.md).

### Inline style

A value written in an element's own `style` attribute, such as `color: red`. It beats every theme
rule, so a theme change doesn't reach it.

More: [design-system/essentials/page-format.md, "Theme values, or a value of its
own"](design-system/essentials/page-format.md).

### Out of flow

Taken out of the page's normal order, so it pushes nothing aside and nothing makes room for it.

More: [design-system/essentials/placing-over.md, "Placing a box over
another"](design-system/essentials/placing-over.md).

### Outline offset

The gap between an outline and the element it's round.

More: [MDN, "outline-offset"](https://developer.mozilla.org/en-US/docs/Web/CSS/outline-offset).

### Specificity

How exactly a rule picks out an element. Within one cascade layer the more exact rule wins: a rule
for "a card that's also featured" beats one for any card.

More: [MDN, "Specificity"](https://developer.mozilla.org/en-US/docs/Web/CSS/Specificity).

### Top layer

Where the browser draws popovers and dialogs: above the whole page, and outside its layout.

More: [MDN, "Top layer"](https://developer.mozilla.org/en-US/docs/Glossary/Top_layer).

## The root theme's words

### Bridge

A part a depth sets so a later rule can read its value, such as its surface's colour.

More: [design-system/themes/root-theme/parts.md,
"Bridges"](design-system/themes/root-theme/parts.md).

### Glow

The ring of colour round a box at loudness 2 or 3 that is current or selected, whether or not it has
a fill of its own.

More: [design-system/themes/root-theme/parts.md, "Fill
parts"](design-system/themes/root-theme/parts.md).

### Part

A custom property the root theme's rules set for each other to read (`--sfx-*`), such as a line's
thickness. Pages and components never set one; a theme built on our root theme does, and the app
reads three.

More: [design-system/themes/root-theme/parts.md, "Our root theme's
parts"](design-system/themes/root-theme/parts.md).

## The editor's words

### Attributes panel

The editor's panel listing a block's classes and settings, and why it has a warning.

### Breadcrumbs

The second row of the editor's top bar, naming the blocks around the cursor; a click on one selects
it.

### Code view

The editor's view of the page as HTML, which can be edited.

### Node view

A block the editor draws with a Vue component. TipTap's name.

More: [design-system/components/README.md, "Components"](design-system/components/README.md).

### Page frame

What's round a page, such as its nav and footer: a page itself, holding a `frame-page` block where
each page shown in it goes.

### Tools

The editor's controls that set classes on a block or on its text: the colours, Corners and the text
styles.

### Unsaved-changes prompt

The question asked before leaving a page with changes not saved.

<!-- end glossary -->
