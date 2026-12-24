---
kind: spec
for: [theme, component, content, maintainers]
---

# Colour

A [theme](../../glossary.md#theme) sets the colours a page uses: the brand colour's shades, neutral
shades, and colours with a use of their own, such as the text colour and the five
[colour roles](../../glossary.md#colour-role). A page builder picks a colour with a class, such as
`sf-bg-primary-5` for a background, which shows solid unless an [alpha](../../glossary.md#alpha)
class beside it says how strongly, such as `sf-bg-alpha-3` (page-format.md, "Classes, not
values").

<!-- begin token list: --sf-primary-* --sf-surface-* --sf-alpha-* --sf-opacity-* -->

```text
--sf-primary-*   The brand colour's shades
                 steps: 1, 2, 3, 4, 5, 6, 7, 8, 9
                 classes: sf-bg-primary-*, sf-color-primary-*, sf-border-primary-*,
                 sf-shadow-color-primary-*
--sf-surface-*   The neutral shades surfaces and lines are drawn from
                 steps: 0, 1, 2, 3, 4, 5, 6, 7, 8, 9
                 classes: sf-bg-surface-*, sf-color-surface-*, sf-border-surface-*,
                 sf-shadow-color-surface-*
--sf-alpha-*     How strongly one colour shows, so a tint or a faint line can be drawn in it
                 steps: 1, 2, 3, 4, 5, 6, 7, 8, 9
                 classes: sf-bg-alpha-*, sf-color-alpha-*, sf-border-alpha-*, sf-shadow-alpha-*
--sf-opacity-*   How see-through a whole element is, its text and pictures included
                 steps: 1, 2, 3, 4, 5, 6, 7
                 classes: sf-opacity-*
```

<!-- end token list -->

Each colour with a use of its own is one [semantic token](../../glossary.md#semantic-token):

<!-- begin token list: --sf-fg_primary --sf-fg_inverted --sf-surface_page --sf-border_color --sf-border_alpha --sf-primary --sf-danger --sf-warning --sf-success --sf-info --sf-primary_ink --sf-danger_ink --sf-warning_ink --sf-success_ink --sf-info_ink --sf-fg_on_primary --sf-fg_on_danger --sf-fg_on_warning --sf-fg_on_success --sf-fg_on_info --sf-accent --sf-accent_ink --sf-fg_on_accent -->

```text
--sf-fg_primary      The colour text is drawn in, unless something says otherwise
                     classes: sf-bg-fg_primary, sf-color-fg_primary, sf-border-fg_primary,
                     sf-shadow-color-fg_primary, sf-fg_primary
--sf-fg_inverted     The colour of text on a fill in the text colour, such as a loud plain button
                     classes: sf-bg-fg_inverted, sf-color-fg_inverted, sf-border-fg_inverted,
                     sf-shadow-color-fg_inverted, sf-fg_inverted
--sf-surface_page    The page's own surface, which everything not raised above it sits on
                     classes: sf-bg-surface_page, sf-color-surface_page, sf-border-surface_page,
                     sf-shadow-color-surface_page
--sf-border_color    The colour of lines that only separate things, such as dividers, a card's edge
                     and a table's lines
                     classes: sf-bg-border_color, sf-color-border_color, sf-border-border_color,
                     sf-shadow-color-border_color, sf-border_color
--sf-border_alpha    How strongly those separating lines show
--sf-primary         The primary colour as a fill: what a box in it is painted with, such as a loud
                     button, a tint or an avatar
                     classes: sf-bg-primary, sf-color-primary, sf-border-primary,
                     sf-shadow-color-primary
--sf-danger          The danger colour as a fill: what a box in it is painted with, such as a loud
                     button, a tint or an avatar
                     classes: sf-bg-danger, sf-color-danger, sf-border-danger,
                     sf-shadow-color-danger
--sf-warning         The warning colour as a fill: what a box in it is painted with, such as a loud
                     button, a tint or an avatar
                     classes: sf-bg-warning, sf-color-warning, sf-border-warning,
                     sf-shadow-color-warning
--sf-success         The success colour as a fill: what a box in it is painted with, such as a loud
                     button, a tint or an avatar
                     classes: sf-bg-success, sf-color-success, sf-border-success,
                     sf-shadow-color-success
--sf-info            The info colour as a fill: what a box in it is painted with, such as a loud
                     button, a tint or an avatar
                     classes: sf-bg-info, sf-color-info, sf-border-info, sf-shadow-color-info
--sf-primary_ink     The primary colour's lines and marks on the page, such as the line round a
                     block or field, a tick and a coloured icon
                     classes: sf-bg-primary_ink, sf-color-primary_ink, sf-border-primary_ink,
                     sf-shadow-color-primary_ink
--sf-danger_ink      The danger colour's lines and marks on the page, such as the line round a block
                     or field, a tick and a coloured icon
                     classes: sf-bg-danger_ink, sf-color-danger_ink, sf-border-danger_ink,
                     sf-shadow-color-danger_ink
--sf-warning_ink     The warning colour's lines and marks on the page, such as the line round a
                     block or field, a tick and a coloured icon
                     classes: sf-bg-warning_ink, sf-color-warning_ink, sf-border-warning_ink,
                     sf-shadow-color-warning_ink
--sf-success_ink     The success colour's lines and marks on the page, such as the line round a
                     block or field, a tick and a coloured icon
                     classes: sf-bg-success_ink, sf-color-success_ink, sf-border-success_ink,
                     sf-shadow-color-success_ink
--sf-info_ink        The info colour's lines and marks on the page, such as the line round a block
                     or field, a tick and a coloured icon
                     classes: sf-bg-info_ink, sf-color-info_ink, sf-border-info_ink,
                     sf-shadow-color-info_ink
--sf-fg_on_primary   The colour of text on a solid primary fill
                     classes: sf-bg-fg_on_primary, sf-color-fg_on_primary, sf-border-fg_on_primary,
                     sf-shadow-color-fg_on_primary, sf-fg_on_primary
--sf-fg_on_danger    The colour of text on a solid danger fill
                     classes: sf-bg-fg_on_danger, sf-color-fg_on_danger, sf-border-fg_on_danger,
                     sf-shadow-color-fg_on_danger, sf-fg_on_danger
--sf-fg_on_warning   The colour of text on a solid warning fill
                     classes: sf-bg-fg_on_warning, sf-color-fg_on_warning, sf-border-fg_on_warning,
                     sf-shadow-color-fg_on_warning, sf-fg_on_warning
--sf-fg_on_success   The colour of text on a solid success fill
                     classes: sf-bg-fg_on_success, sf-color-fg_on_success, sf-border-fg_on_success,
                     sf-shadow-color-fg_on_success, sf-fg_on_success
--sf-fg_on_info      The colour of text on a solid info fill
                     classes: sf-bg-fg_on_info, sf-color-fg_on_info, sf-border-fg_on_info,
                     sf-shadow-color-fg_on_info, sf-fg_on_info
--sf-accent          The accent colour as a fill: what a box that is picked out is painted with,
                     such as a current or selected tint and a featured box
                     classes: sf-bg-accent, sf-color-accent, sf-border-accent,
                     sf-shadow-color-accent
--sf-accent_ink      The accent colour's lines and marks on the page, such as a current item's edge
                     and a tick
                     classes: sf-bg-accent_ink, sf-color-accent_ink, sf-border-accent_ink,
                     sf-shadow-color-accent_ink
--sf-fg_on_accent    The colour of text on a solid accent fill
                     classes: sf-bg-fg_on_accent, sf-color-fg_on_accent, sf-border-fg_on_accent,
                     sf-shadow-color-fg_on_accent, sf-fg_on_accent
```

<!-- end token list -->

Each colour role (primary, danger, warning, success, info) means what its `sf-variant-*` class
means (boxes.md, "Variants").

## The brand and the accent

The brand (`primary`) says whose site it is and the main thing to do
(`sf-variant-primary`). The [accent](../../glossary.md#accent) marks what is acted on or picked
out: links, what a person has picked (current and selected) and what the site promotes (featured).
It isn't a [colour role](../../glossary.md#colour-role), as no class means "accent": the [theme](../../glossary.md#theme) draws
those in it. Unset, the accent, its [ink](../../glossary.md#ink)
and its text are the brand's, so a theme with one colour sets the brand alone.

## Semantic classes

A semantic class sets one CSS property to the [semantic token](../../glossary.md#semantic-token)
it's named after, underscores and all:

```text
sf-fg_primary    color:        rgb(var(--sf-fg_primary))
sf-border_color  border-color: rgb(var(--sf-border_color) / var(--sf-border_alpha))
```

Writing one says the property follows the [theme](../../glossary.md#theme)'s value for that use;
the theme sets the value, its [alpha](../../glossary.md#alpha) included, so an alpha class doesn't
change it. For the same colour at another alpha, write its colour class:
`sf-border-border_color sf-border-alpha-3`.

A semantic class that sets `color`, such as `sf-fg_inverted`, on a [block](../../glossary.md#block)
colours all of its text, as a colour class there does (page-format.md, "Text styles").

## For theme and component authors

**Cascade layers.** Semantic classes are in the `sf-semantic`
[cascade layer](../../glossary.md#cascade-layer). The colour and [alpha](../../glossary.md#alpha)
classes are in `sf-utility`, the layer after it, so where a semantic class and a colour class set
the same property on one element, the colour class wins (cascade-layers.md).

### Fill and ink

Each [colour role](../../glossary.md#colour-role) has a [**fill**](../../glossary.md#fill), which a
coloured box is painted with (a [loud](../../glossary.md#loudness) button, a tint, an avatar) and
which stays bright, and an [**ink**](../../glossary.md#ink), for lines and marks on the page, such
as the line round a [block](../../glossary.md#block) or a field, a quote's stripe or a coloured
icon. An ink reaches 3:1 against its
[theme](../../glossary.md#theme)'s background (WCAG 1.4.11); a bright fill can't, and a fill dark
enough to would make every loud button and tint heavy. "Ink" names the job, not a border: a theme
needn't draw borders at all.

Every colour role has an ink, as a line or mark in any role's colour is a common need, for page
builders as much as for theme and component authors.

Text on a solid fill has a [token](../../glossary.md#token) of its own for each colour role,
`fg_on_*`. These follow their fill, not light or dark mode. `fg_inverted` is for a neutral fill
(one in the text colour), where flipping with the mode is right.

Theme authors: set each colour role's `fg_on_*` once, whichever mode is on. A theme that changes a
colour role's fill sets its `fg_on_*` to match, and its ink too where the ink isn't the fill: an
ink it leaves unset keeps the [root theme](../../glossary.md#root-theme)'s value
(docs/design-system/themes/README.md), and doesn't follow the new fill.

The accent has a fill, an ink and its text, as a colour role has. A theme that sets the accent's
fill sets its text and ink too: left unset, they stay what the theme below sets, the brand's by
default, which needn't read on the new fill.

### Colours and alpha

A colour [token](../../glossary.md#token)'s value is its red, green and blue: three numbers
separated by spaces, with no `rgb()` round them:

```css
--sf-primary-5: 59 110 165;
--sf-fg_primary: 28 30 34;
```

The rule that uses it adds `rgb()`, and an [alpha](../../glossary.md#alpha) where it wants one:

```css
background: rgb(var(--sf-primary-5)); /* solid */
background: rgb(var(--sf-primary-5) / var(--sf-alpha-3)); /* an alpha step */
background: rgb(var(--sf-primary-5) / calc(var(--sf-alpha-8) / 2)); /* worked out from a step */
```

So one colour token serves every alpha, and the classes add up rather than multiply: a class for
each colour and one for each alpha step, not one for every colour at every alpha.

A colour with an alpha of its own (`--sf-border_color`'s is `--sf-border_alpha`) is drawn at that
alpha by its colour classes, and an alpha class still changes it.

**An alpha is set where its colour is used.** A component's CSS, a
[bundle](../../glossary.md#bundle) and a [theme](../../glossary.md#theme)'s own rules for classes
all set a colour's [alpha](../../glossary.md#alpha) where they use it, from the `--sf-alpha-*`
[tokens](../../glossary.md#token): a step, or a value worked out from one (half a step), as a colour
mix works from the theme's colours; never a number of their own. A tint used in many places,
which a theme should be able to change as one, gets a
[semantic token](../../glossary.md#semantic-token) of its own.

Why: a theme built on another changes alpha by setting the alpha steps' values, which a number
written in place of a step doesn't follow.

### Pair properties

A [pair property](../../glossary.md#pair-property) lets two classes make one CSS property together,
without an [inline style](../../glossary.md#inline-style). The colour class sets the CSS property,
reading the pair property; the [alpha](../../glossary.md#alpha) class sets the pair property.

```css
@layer sf-utility {
	.sf-bg-primary-5 {
		--sf-bg-alpha: 1; /* reset */
		background-color: rgb(var(--sf-primary-5) / var(--sf-bg-alpha));
	}
	.sf-bg-alpha-3 {
		--sf-bg-alpha: var(--sf-alpha-3); /* sets the pair property */
	}
}
```

So a colour class alone draws solid, or at its colour's own alpha; an alpha class alone draws
nothing; and the alpha class wins over the colour class's reset in whichever order the two are
written.

The pairs, each in one family: `sf-bg-*` + `sf-bg-alpha-*`, `sf-color-*` + `sf-color-alpha-*`,
`sf-border-*` + `sf-border-alpha-*`, `sf-shadow-color-*` + `sf-shadow-alpha-*`.
