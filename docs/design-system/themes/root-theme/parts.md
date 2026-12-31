---
kind: root-theme
for: [theme, maintainers]
---

# Our root theme's parts

Our [root theme](../../../glossary.md#root-theme)'s rules pass values to each other through its
[parts](../../../glossary.md#part): one rule sets a part, others read it, and the theme makes CSS
properties from them (a box's `background-color` and `color`, the line's outline, the padding, a
[scroll area](../../../glossary.md#scroll-area)'s mask). A [theme](../../../glossary.md#theme) built
on ours sets a part where it changes the look the part carries
(docs/design-system/themes/root-theme/README.md, "A theme built on ours"). Each list below names a
part as the theme file does, with its note; a part doesn't pass down to the boxes inside unless its
list says so. In the stylesheet, each is named after our theme's class, `theme-root`
(docs/themes.md, "A theme's parts in the stylesheet").

Our root theme also sets some of the spec's
[custom properties](../../../glossary.md#custom-property), which aren't its own. The line's width
and gap (`--sfx-line-width`, `--sfx-line-gap`) and the focus ring's
[alpha](../../../glossary.md#alpha) (`--sfx-ring-alpha`) are set by a root theme for the app to
read. The divider (`--sf-divider`) is set by any theme for the lines the
[fixed CSS](../../../glossary.md#fixed-css) draws (both in docs/design-system/themes/README.md,
"Parts the app reads"). So is the padding [layout channel](../../../glossary.md#layout-channel),
`--sf-padding` (spacing.md, "Layout channels").

## Bridges

A [bridge](../../../glossary.md#bridge) carries a value from a [depth](../../../glossary.md#depth)
to the boxes inside it: the depth's rule sets the part and draws its own look from it, and a
context or state rule in a later [cascade layer](../../../glossary.md#cascade-layer) that needs the
value reads it. A bridge passes down, so a box reads the value of the nearest
[surface](../../../glossary.md#surface). Content authors never touch these.

<!-- begin part list: surface-color depth-radius depth-shadow -->

```text
surface-color   What a box's content sits on: set by each box that paints its own solid background
                (a depth's surface, a fill, a code block's); what a floating box, a pinned element
                and the focus ring's inner band take.
                passes down to the boxes inside
depth-radius    A depth's corners: a panel flush with the screen on three sides puts them back on
                its open side.
                passes down to the boxes inside
depth-shadow    A depth's shadow: a floating tint takes it back.
                passes down to the boxes inside
```

<!-- end part list -->

`surface-color` is set by each box that paints its own solid background: a depth's surface, a
[loud](../../../glossary.md#loudness) or tinted box's [fill](../../../glossary.md#fill) (`sf-loudness-2`
or `sf-loudness-3` with a [variant](../../../glossary.md#variant)), and a code block's background,
from the theme's code colours. It's read by a floating box (`sf-is-overlay`), a
[pinned](../../../glossary.md#pinned) element with content passing under it, the focus ring past a
line and a selected swatch's dot;
`depth-radius` by the rules for a panel flush with the screen on three sides; `depth-shadow` by a
floating tint (`sf-is-overlay` with `sf-loudness-2` and a [variant](../../../glossary.md#variant)).

Two rules for writing them:

- **Setting**: a [bundle](../../../glossary.md#bundle)'s rule sets any value a later rule might
  plausibly want to read as a part, and draws its own property from that part, so the two always
  match. It's cheap to add at the start, and awkward once themes have shipped without it.
- **Reading**: a rule that reads a [bridge](../../../glossary.md#bridge) says what to use where none
  is set: the first that's set, with a safe value last (a floating tint's shadow is `depth-shadow`,
  else none), or the part's default (`surface-color` is the page's surface).

Why: reading the [token](../../../glossary.md#token) beneath instead (`--sf-radius-2`), or
writing [compound selectors](../../../glossary.md#compound-selector) for each
[bundle](../../../glossary.md#bundle), ties the reader to the current theme's choice, and breaks
under any theme that draws the bundle another way.

Theme authors: a [theme](../../../glossary.md#theme) built on our
[root theme](../../../glossary.md#root-theme) changes a depth's surface, corners or shadow by
setting its bridge, which the depth draws from. A theme that sets the CSS property instead changes
the box, but the rules that read the bridge still get the root theme's value.

## Line parts

The line round an element (an outline, so it moves nothing) says several things at once, each
through a [part](../../../glossary.md#part) of its own, so no combination hides another. Its colour,
dashes and [alpha](../../../glossary.md#alpha) are our [root
theme](../../../glossary.md#root-theme)'s parts:

<!-- begin part list: line-color line-style line-alpha -->

```text
line-color   The line round a box (an error, a warning, targeted, a hovered swatch). Each class that
             means something about it sets its part, and the same line is drawn from them all, so a
             targeted box with an error keeps its dashes and colour.
line-style   The line's dashes: an error's and a warning's differ, so they don't rest on colour
             alone.
line-alpha   How strongly the line shows.
```

<!-- end part list -->

Its width and gap are the spec's parts, which our [root theme](../../../glossary.md#root-theme)
sets. Each class sets what it says:

- **Colour**: the danger [ink](../../../glossary.md#ink) for an error (`sf-is-error`), the warning
  ink for a warning (`sf-is-warning`), the text colour on a swatch under the pointer, else the accent's
  ink.
- **Dashes**: dashed for an error, dotted for a warning, else solid.
- **Alpha**: half (`--sf-alpha-5`) when [targeted](../../../glossary.md#targeted)
  (`sf-on-targeted`), a quarter on a swatch under the pointer, else full.
- **Width** (`--sfx-line-width`): thick (`--sf-stroke-3`) when
  [targeted](../../../glossary.md#targeted), else thin (`--sf-stroke-2`).
- **Gap** (`--sfx-line-gap`): a gap (`--sf-stroke-2`) round a swatch (`sf-swatch`); for an error or
  warning, minus the line's width, so the line lies wholly inside the box, over its edge; else none,
  and the line lies over the element's 1px edge.

Each class that means something about the line (an error, a warning,
[targeted](../../../glossary.md#targeted), and a colour swatch under the pointer, which draws it
faint as a hint) also draws it, from all the parts there, taking the default for any part left
unset. Every one draws the same line, so it doesn't matter which rule wins, and no combination needs
its own rule.

The gap is the line's [outline offset](../../../glossary.md#outline-offset). A swatch that can be
pressed keeps a margin as wide as its gap, all round, from the [fixed
CSS](../../../glossary.md#fixed-css), so even set the smallest spacing apart, its line and focus
stay off the next one; a colour shown inside a button has none, so it doesn't grow the button.

Why: an error or warning is at full [alpha](../../../glossary.md#alpha), so it reaches 3:1 wherever
it is (at half alpha, 2.0–2.5:1), and its dashes repeat its colour on purpose, so it doesn't rest on
colour alone. Wide and faint is what says "targeted", in whatever colour the line has: a targeted
[block](../../../glossary.md#block) with an error keeps its dashes and colour. A targeted line is a
hint, so it isn't held to 3:1: the warnings count, "Next warning" and the
[breadcrumbs](../../../glossary.md#breadcrumbs) show the same.

The line lies over the element's 1px edge (just inside its box where it has none), so its
neighbours 4px away stay clear; a swatch alone keeps a gap, so the line doesn't meet its colour.
The line is an outline, not a thicker coloured border, because a border is part of the box's size:
thickening it would move the page, and most blocks have none to colour.

None of the line's parts passes down, its width and gap included, as the
[layout channels](../../../glossary.md#layout-channel) don't: a targeted box doesn't thicken the
lines inside it.

**A state changes no edge but a field's.** An error or warning shows with the line only, as
colouring the element's edge as well would show two lines. A field's own edge goes clear under it,
so the gaps between its dashes are empty, and keeps its width, so nothing moves. Every other edge
stays as it is: a Card's, a divider's or an author's border is never hidden, and under a
[targeted](../../../glossary.md#targeted) line, which is faint, an edge shows as a thinner, lighter
line, which reads fine.

## Keyboard focus

Keyboard focus is a 2px ring in the text colour, as the brand colour falls short of 3:1 on white,
and the text colour reads on any [theme](../../../glossary.md#theme)'s page. On an element with no
line, the ring is the default focus outline. That outline isn't our
[root theme](../../../glossary.md#root-theme)'s: the app's
[fixed CSS](../../../glossary.md#fixed-css) draws it under every root theme, `--sf-stroke-2` wide,
in `--sf-fg_primary`, at the ring's [alpha](../../../glossary.md#alpha) (below).

The line is an outline too, so it would replace that default outline. Our root theme draws the
ring itself instead: each class that draws the line also draws the ring with focus, as a shadow
reaching just past the line. The line stays where it is, and focus and every
[part](../../../glossary.md#part) of the line show together. A shadow can't leave a hole, so under
the line it takes the colour of what the element sits on (`surface-color`): a dashed or faint line's
gaps look as they do unfocused. On a [fill](../../../glossary.md#fill) that doesn't set it (a
[loud](../../../glossary.md#loudness) button, a hover wash), the gaps show the colour of the box
the fill is in instead of the fill. Round an element with a background of its own that sets it (a
card, a loud or tinted box with a variant, a code block), they show the element's own colour
instead of what is round it. 1px, an accepted limit.

The ring is drawn with the element's own shadow, not in its place: a shadow holds a list, so the
element's shadow is the ring, then its own shadow, each a part of its own. Every rule that gives an
element a shadow sets `own-shadow` (a depth's, a [stuck](../../../glossary.md#stuck) bar's, a
theme's on a state, such as a lift
under the pointer), and every class that draws the line sets `ring-shadow` with focus, so whichever
rule wins draws both. A shadow utility's (`sf-shadow-*`) isn't one of these parts, as the
[fixed CSS](../../../glossary.md#fixed-css) draws it under every root theme, so it still gives way
to the ring: an accepted limit.

<!-- begin part list: own-shadow ring-shadow -->

```text
own-shadow    An element's own shadow: a depth's, a stuck bar's, a theme's on a state. The ring past
              a line is drawn with it, not in its place, so both show. A shadow list can't hold
              none, so none is a shadow that draws nothing.
ring-shadow   The focus ring past a line, set by each class that draws the line, with focus: drawn
              before the element's own shadow.
```

<!-- end part list -->

A dropdown is no different: with focus alone it shows the default outline, with an error the
dashed line and the ring outside it. A field typed into shows its cursor instead (below). In
[high contrast](../../../glossary.md#high-contrast) (CSS's forced colours) the ring past a line,
being a shadow, isn't drawn, but the line is, in the person's highlight colour while focused;
current and selected draw their own (docs/design-system/themes/README.md, "High contrast").

The ring's alpha is the spec's part `--sfx-ring-alpha`: the default outline reads it
(docs/design-system/themes/README.md, "Parts the app reads"), and so does our ring past a line. A
look that shows focus another way sets it to 0, never `outline`, which under our root theme is also
an error's line. Alpha, not width: high contrast draws a transparent outline in its own colour, so
focus still shows there, but no outline 0 wide.

**A field typed into shows focus with its cursor** (`input` and `textarea` with `sf-field`): no
ring, as the ring's [alpha](../../../glossary.md#alpha) is set to 0. Browsers show focus
(`:focus-visible`) on such a field clicked as well as tabbed to, unlike a button, so the ring would
make a click look like Tab, which most sites don't. The browser's own cursor is the focus indicator:
the W3C's guidance names it a text field's (Understanding 2.4.7, its examples; 1.4.11, its text
input figure), so its colour is never restyled. A dropdown has no cursor, so it keeps the ring,
which a click doesn't show. [High contrast](../../../glossary.md#high-contrast) still draws the
outline. A [quiet](../../../glossary.md#loudness) field's text is at full alpha while it's typed
in, contained or not, as it's what's being written; the rule names focus, so it's in the state
layer and wins over quiet.

**A contained field shows focus as a field** (`sf-field sf-is-contained`): while it's
typed in, it takes a wash of its text's colour at the theme's second
[alpha](../../../glossary.md#alpha) step (20%), with no ring, and its text at full alpha as any
[quiet](../../../glossary.md#loudness) field's is. Under the pointer it has the first step (10%), so
both go towards its text's colour and typing is the stronger. A wash of its text's colour shows on
any [surface](../../../glossary.md#surface), the page's own included, so the
[theme](../../../glossary.md#theme) needn't know what the box is and the editor's top bar can be the
page's colour, where the page's colour at half alpha goes the other way from hover and vanishes on
the page. It has no edge, as nothing contained has one. At rest it reads as a title (the editor's
page name). It stays contained while typed in, as it still is, so the look is the theme's rule, not
classes taken off. Its ring's alpha is set to 0, so an error's line stays. The rule names focus, so
it's in the state layer, and the hover wash doesn't take its place while typing.

## Fill parts

A box's [fill](../../../glossary.md#fill) is what it has for its
[loudness](../../../glossary.md#loudness) or kind (a loud button, a tinted danger box) or an
element's own colour (an avatar, a [badge](../../../glossary.md#badge)). Its
[surface](../../../glossary.md#surface) is what it's made of (a
[depth](../../../glossary.md#depth)'s surface, a field). A context (`sf-is-overlay`,
`sf-is-contained`, a [pinned](../../../glossary.md#pinned) cell) changes the surface, never the
fill. A context's rules are in a later [cascade layer](../../../glossary.md#cascade-layer) than a
fill's, so if they changed the fill, a loud label would lose its fill when it floated, and every
fill would go when contained.

<!-- begin part list: fill-color fill-edge-color fill-alpha fill-fade-color -->

```text
fill-color        A box's own fill: a loud or tinted box, a badge, an avatar. Surfaces and contexts
                  never change it, so whichever rule wins draws the same fill.
fill-edge-color   A fill's edge: a tint's in its colour's ink, a loud fill's faint in its text's
                  colour. It goes with the fill, so floating or contained keeps it.
fill-alpha        A loud fill fades a little under the pointer and more when pressed, rather than
                  taking a tint over it, and stays solid enough for its text. Unset draws the fill
                  as it is.
fill-fade-color   What a loud fill fades towards under the pointer and when pressed, set where the
                  fill's text is as light or as dark as the page (white on a light page), so the
                  fade moves away from its text. Unset fades towards what is behind the box.
```

<!-- end part list -->

<!-- begin part list: state-fill-color base-background-color -->

```text
state-fill-color        What current and selected fill a box with. A box's own fill comes first, so
                        a loud or tinted box keeps it.
base-background-color   A box's own surface, under any wash. A context changes it, never a fill.
```

<!-- end part list -->

A box's background is made from these: its fill, at its fill [alpha](../../../glossary.md#alpha);
else what current or selected fills it with; else the wash over its own surface (below). So
whichever rule wins draws the same fill, and a fill beats a surface on the same box. A loud fill
fades a little under the pointer and more when pressed, towards what is behind it; a colour whose
text is as light or as dark as the page (white on a light page) fades towards the page's text
instead, so it moves away from its text. A fill's edge goes with the fill: a floating
surface or a contained box draws its border from `fill-edge-color` where the box has one, so a tint
keeps its coloured border and a loud button its faint one.

[Current](../../../glossary.md#current) (`sf-on-current`) fills a box with its colour's tint
(`state-fill-color`), so a box with a fill keeps it while current, as with a context. The tint is
its colour's, made as a tinted box's ("Colour, tint and wash"), and its edge is the fill's edge,
else the colour's [ink](../../../glossary.md#ink) (`ink-color`); a box with no colour takes the
accent's. A box at loudness 2 or 3 that is current also shows it by a
[glow](../../../glossary.md#glow) round it in its colour's ink, drawn by its `::before`, which takes
the ink part from the box: one with a fill keeps its fill and its fill's edge, and one without (a
loudness-2 button with no colour, a loud card) shows the tint as well.
[Selected](../../../glossary.md#selected) (`sf-on-selected`) looks the same; a swatch, whose colour
hides a tint, shows it its own way.

Theme authors: a [theme](../../../glossary.md#theme) changes a fill by setting its part, never
`background`:

- On the selector the [root theme](../../../glossary.md#root-theme) sets the fill on, or a stronger
  one: a weaker selector loses to the root's ([specificity](../../../glossary.md#specificity)
  counts before a theme's scope).
- A fill the root theme doesn't have sets `fill-color` and makes the background from it.
- A surface of its own sets `base-background-color`, and a context's border reads
  `fill-edge-color` first, or it paints over a fill or its edge.
- Hover and press change a fill through its parts, never by painting over it: a loud fill's alpha
  drops and a tint takes more of its colour, so a theme that changes a fill keeps them working.

## Colour, tint and wash

A [variant](../../../glossary.md#variant) (`sf-variant-*`) gives a box its colour: the colour a
tint and a colour's text are made from, and its [ink](../../../glossary.md#ink) for edges and
glows. A box with no colour takes the accent's.

<!-- begin part list: color ink-color -->

```text
color       The colour a box wears (a variant): what its tint and its text are made from. Unset is
            the accent's.
ink-color   The colour's ink, for edges and glows: current's and selected's edge, and a loud box's
            glow. Unset is the accent's.
```

<!-- end part list -->

A tint is the colour mixed into a base: more of it under the pointer and pressed, so the hover
still shows on a tinted box. A featured tint has more at rest (20%), so a featured card stands out
on the grey page as on white. Our dark theme sets the tint's base to the page.

<!-- begin part list: tint-color tint-at-rest tint-step tint-base-color -->

```text
tint-color        A tint: the colour, else the accent's, mixed into the tint base, more under the
                  pointer and pressed. A tinted box and a current one in the same colour match.
tint-at-rest      How much of the colour a tint has at rest.
tint-step         Each of hover and press adds 10% more of the colour to a tint, so the hover still
                  shows on a tinted box.
tint-base-color   What a tint is mixed into: white in light, as what's raised is.
```

<!-- end part list -->

A wash is a faint layer over a box's surface, where it has no fill: a
[loudness](../../../glossary.md#loudness)-2 button's at rest (10%), and hover and press (10% and
20%; a step more at loudness 2, 20% and 30%). A contained field typed in has 20%, and a drag handle
being dragged a wash of the accent. A contained box drops its resting wash; hover and focus, in a
later layer, still wash it.

<!-- begin part list: wash-color wash-amount -->

```text
wash-color    A faint layer over a box's surface: under the pointer, pressed, an ordinary button at
              rest. In the text's colour, so a coloured thing gets a tint in its colour, and a
              control shows on any surface without knowing which.
wash-amount   How much of the wash colour shows over the surface, read from the alpha steps.
```

<!-- end part list -->

## Text parts

A box's text is made from three parts, in this order: what a state or a combination shows
(`shown-text-color`), else what a colour or a fill says (`text-color`), both at full strength, else
the colour the box resets to (`base-text-color`) at its [alpha](../../../glossary.md#alpha)
(`text-alpha`).

<!-- begin part list: shown-text-color text-color base-text-color text-alpha -->

```text
shown-text-color   What a state or a combination shows instead: current's and selected's colour
                   text, a tinted box's surrounding text, a drag handle's accent ink.
text-color         What a colour or a fill says a box's text is, a link's accent text included.
base-text-color    The text a box resets to: a surface's or a field's own text colour. Its default
                   is the colour around the box.
text-alpha         How strongly the plain text shows: quiet text at 70%, strong enough to read on
                   every surface, and full under the pointer. A colour's or a state's text isn't
                   faded (the text colour shows it at full): quiet says less by dropping the edge
                   and fill, as other systems' muted text is neutral (faded, light's brand text fell
                   to 2.90:1 and dark's red icon on a menu to 1.82:1). Unset draws the text as it
                   is.
```

<!-- end part list -->

A colour's text is made from the colour, mixed with the text colour and its chroma doubled, so it
reads at 4.5:1; under the pointer and pressed it steps towards the text colour.

<!-- begin part list: colored-text-color text-mix text-step -->

```text
colored-text-color   A colour's text: the colour, else the accent's, mixed with the text colour and
                     its chroma doubled, so it stays colourful and reads at 4.5:1; stepped towards
                     the text colour under the pointer and pressed.
text-mix             How much of the colour goes into a colour's text, mixed with the text colour.
text-step            Under the pointer and pressed, coloured text steps a quarter of the way towards
                     the text colour, so it keeps 4.5:1 on the tint (at full colour light's green
                     fell to 3.60:1 pressed, dark's blue 3.22:1), while colours keep their full
                     strength at rest. It passes down, so a coloured count inside a button steps
                     with it. Accepted: dark's red and blue pressed on a menu or modal, 4.07 and
                     3.82:1, as the tint is made from the text and lightens with it.
                     passes down to the boxes inside
```

<!-- end part list -->

A [fill](../../../glossary.md#fill) is a [loud](../../../glossary.md#loudness) button, chip, tag,
status or [counter](../../../glossary.md#counter), a loud colour, an avatar or the switch's knob; it
sets `text-color` to its `fg_on_*` (or `fg_inverted`). A fill's text and a colour's text, and its
icon, are at full alpha, so quiet doesn't fade them. A field's hint (its placeholder) isn't its
text: the text colour at quiet's alpha (70%), read by none of the parts, so hover doesn't brighten
it, and italic, so it reads as nothing entered yet beside quiet text at the same alpha, the editor's
"Untitled" too.

Quiet is dimmed, never past what can be read: quiet text reaches 4.5:1 and a quiet icon or the drag
handle 3:1 on the page, a bar, a menu and a modal. [Selected](../../../glossary.md#selected) and
[current](../../../glossary.md#current) show the box's `text-color`, else its colour's text: a
coloured thing keeps its colour and a loud one its fill's text, one rule each. A tinted box shows
the text around it, and drops a solid fill's own text with the fill: current on a tinted avatar
shows its colour's text, not white initials on the tint. A menu's parent item (`sf-on-ancestor`)
shows what current does, with no light: on a loud box, its fill's text, as a colour's text is mixed
to read on the page. On a washed box (`sf-loudness-2`) it keeps the box's own text, as the wash
follows the text and would darken under the brand's.

Why: hover sets full alpha and a step, and leaves the colour: a warning stays amber under the
pointer, a step towards the text colour, on a tint in its colour. Setting the text back to its
parent's colour (`color: inherit`, to undo quiet) would take every colour's away, so selected,
current and hover would each need a rule per colour to put it back. Selected shows `text-color`
first, so its text doesn't beat a loud fill's (violet on lilac, 2.72:1).

Theme authors: a [theme](../../../glossary.md#theme) changes text by setting its part, never
`color`, as with fills. A colour sets its text on its own class (`sf-variant-featured`, in
`sf-variant`), so a theme that wants, say, a featured box's text in the theme's text colour sets
`text-color` to `--sf-fg_primary` on that class, in that layer and scoped to the theme.

## Padding

A box's padding is made from parts, so a size, a box's own room and a line of text each say their
piece once. Each side's padding is its size's (`--sf-padding`), else what the box has without one:
none for most boxes, and their own for a chip, tag or status, a
[counter](../../../glossary.md#counter) with a fill, a code block and a table cell; a cell its element
doesn't say (`sf-cell`) has a table cell's.

<!-- begin part list: block-padding inline-padding -->

```text
block-padding    The padding above and below: its size's, else what it has without one.
inline-padding   The padding at the sides: its size's, else what it has without one.
```

<!-- end part list -->

<!-- begin part list: block-padding-without-a-size inline-padding-without-a-size -->

```text
block-padding-without-a-size    Above and below, with no size class: none for most boxes; a compact
                                unit, a code block and a table cell have their own.
inline-padding-without-a-size   At the sides, with no size class: none for most boxes; a compact
                                unit, a code block and a table cell have their own.
```

<!-- end part list -->

A list (1.5em, for its markers) and a nested box (a step off its guide line) set their own padding
at the start in place of the side padding, and a drop-down list keeps room at its end for its
arrow.

<!-- begin part list: start-padding arrow-room -->

```text
start-padding   Room at the start in place of the side padding: a list's markers, a nested box's
                step off its guide line.
arrow-room      Room at the end for a drop-down list's arrow.
```

<!-- end part list -->

A box that holds a line of text, and isn't only an icon or a switch, gives back the room its line
height leaves above and below its letters, so on one line it's as tall as one wearing
`sf-single-line`, and takes up to 0.25em more at its sides, never more than its padding.

<!-- begin part list: holds-text only-an-icon shows-text -->

```text
holds-text     The box holds a line of text, whose line height leaves room above and below its
               letters.
only-an-icon   Its content is one icon or picture, or it is a switch, so its padding stays even.
shows-text     Holds text and isn't only an icon: the paddings give it a text box's room.
```

<!-- end part list -->

## Scroll areas' edges and arrows

A [scroll area](../../../glossary.md#scroll-area) with content hidden past an edge
(`sf-is-overflow-*`) fades that edge over 60px. An edge holding a
[pinned](../../../glossary.md#pinned) element (`sl-pin-*`) doesn't fade: the pinned element turns
solid in the [surface](../../../glossary.md#surface) it sits on, with a shadow just outside it.

<!-- begin part list: top-edge-fades right-edge-fades bottom-edge-fades left-edge-fades -->

```text
top-edge-fades      Content is hidden past this edge, so the edge fades to show it. An edge holding
                    a pinned element doesn't fade, as the fade would cover the pinned element, which
                    shows the hidden content itself.
right-edge-fades    Content is hidden past this edge, so the edge fades to show it. An edge holding
                    a pinned element doesn't fade, as the fade would cover the pinned element, which
                    shows the hidden content itself.
bottom-edge-fades   Content is hidden past this edge, so the edge fades to show it. An edge holding
                    a pinned element doesn't fade, as the fade would cover the pinned element, which
                    shows the hidden content itself.
left-edge-fades     Content is hidden past this edge, so the edge fades to show it. An edge holding
                    a pinned element doesn't fade, as the fade would cover the pinned element, which
                    shows the hidden content itself.
```

<!-- end part list -->

A framed scroll area (`sl-scroll-frame`) whose child scrolls sideways (`sl-scroll-x`) shows an
arrow on each side with content hidden past it, and drops it where the frame holds a pinned element
on that side.

<!-- begin part list: left-arrow-shown right-arrow-shown left-pinned right-pinned -->

```text
left-arrow-shown    A framed scroll area has content hidden past this side: the frame shows an arrow
                    there, drawn on the frame so the fade doesn't hide it. Horizontal only until a
                    framed vertical scroll area exists.
right-arrow-shown   A framed scroll area has content hidden past this side: the frame shows an arrow
                    there, drawn on the frame so the fade doesn't hide it. Horizontal only until a
                    framed vertical scroll area exists.
left-pinned         The frame holds a pinned element on this side, which drops the arrow as it drops
                    the fade. A pinned element in a nested scroll area drops it too, a known limit.
right-pinned        The frame holds a pinned element on this side, which drops the arrow as it drops
                    the fade. A pinned element in a nested scroll area drops it too, a known limit.
```

<!-- end part list -->
