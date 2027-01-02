---
kind: root-theme
for: [theme, maintainers]
---

# Our root theme

Our [root theme](../../../glossary.md#root-theme) sets every [token](../../../glossary.md#token)'s
value and the rules that draw the `sf-` classes; our dark theme is built on it and changes what dark
needs. Their looks and values follow, in light and dark, each with its reason. On this app ours is
the root theme under every other, so every [theme](../../../glossary.md#theme) is built on it and
also follows its own [parts](../../../glossary.md#part): the last section says how, and parts.md
describes each.

## Surfaces and padding

**Surfaces.** [Depth](../../../glossary.md#depth) 0 is the page's
[surface](../../../glossary.md#surface), `--sf-surface_page`: one shade of the surface range
`--sf-surface-*`, whose shade 0 is the end farthest from the text colour. Whatever has no depth
reads it too, such as the page itself and a focus ring's gap. Light and dark show height
differently, as light and dark [themes](../../../glossary.md#theme) usually do, so the
[root theme](../../../glossary.md#root-theme)'s depth rules set light's shades and the dark theme's
own rules set dark's. Only a depth's own rules read its shade, so it needs no
[token](../../../glossary.md#token).

- Light, as apps usually are: a grey page (shade 2, `#f4f4f5`), and everything raised off it white
  (shade 0), each depth lifted by its shadow; what floats also has an edge, as it can sit over a
  white card ("Floating boxes"). Fields are white. Text only ever sits on white or the page, so a
  colour's text that reads on the page reads everywhere. Darker greys are for lines and fills.
- Dark: the page is shade 1 (`rgb(26,32,40)`), as a black page is harsh; depths 1 and 2 each a
  step lighter (shades 2 and 3, at 1.24:1 and 1.16:1 to the shade below), as shadows barely show
  on dark, so its shadows are also stronger (40%); depth 3 takes depth 2's shade. Fields are the
  page's colour.

A surface on another surface isn't held to a contrast ratio; a control's edge is, and a field has
its 3:1 edge.

**Surface padding**: every [surface](../../../glossary.md#surface) (`sf-depth-*`) pads itself by
`--sf-padding`, which its size sets (`sf-size-*`). [Depths](../../../glossary.md#depth) 1 to 3
default it to a card's padding; depth 0, the page's surface, has no default, as a page isn't
padded unless a size asks for it. So a depth-0 box that is also an
[inset](../../../glossary.md#inset) is a plain inset: the page's margin at its sides, and its size's
padding only at its top and bottom.

**Chips, tags and statuses** pad by `--sf-padding` too, and so does a
[counter](../../../glossary.md#counter) with a fill ([loud](../../../glossary.md#loudness), or
tinted in a colour), each falling back to the `2xs` spacing step:
`var(--sf-padding, var(--sf-spacing-2xs))`. A chip, tag or status at loudness 2 with no colour
gets the light wash of the text colour a button has at that loudness, so it still shows as one.

## Colours

**Inks** (colour.md, "Fill and ink"): in light, every [ink](../../../glossary.md#ink) is a colour of
its own, picked to read as a line on the page, so a [theme](../../../glossary.md#theme) built on
ours that changes a [fill](../../../glossary.md#fill) sets that fill's ink too. In dark, the fills
already reach 3:1 on the page, so the brand, warning and success inks are set to their fills'
[tokens](../../../glossary.md#token) and follow a changed fill; danger and info have inks of their
own.

**Text on a fill** (`fg_on_*`) is white on danger and info, and dark on the brand, warning and
success, where white falls short of 4.5:1 on the [fill](../../../glossary.md#fill), as most systems
do.

**Danger** is crimson, so it doesn't look like the brand.

**Coloured text** is neither a colour's [fill](../../../glossary.md#fill) nor its
[ink](../../../glossary.md#ink), but made from the fill: each colour's text is its fill
[token](../../../glossary.md#token) (`--sf-danger`) mixed half with the text colour
(`--sf-fg_primary`), chroma doubled
(`oklch(from color-mix(in oklab, <fill> 50%, <text>) l calc(c * 2) h)`), which reaches 4.5:1 on
the page in light and dark; dark's red is mixed at 40%, to reach 4.5:1 on a menu. The brand's text
(`sf-variant-primary`) and the accent's (text links, `sf-variant-featured`, `sf-on-current`,
`sf-on-selected`, `sf-on-ancestor`) follow the same rule, from `--sf-primary` and `--sf-accent`;
plain lilac on white is 2.04:1. A menu's parent item (`sf-on-ancestor`) shares the
[current](../../../glossary.md#current) item's text colour without its tinted box, so plain, parent
and current items still differ; the accent faded to 70% would be 1.53:1 on the light header. On a
box with a fill, both keep the fill's text, and only current lights up; on a washed box
(`sf-loudness-2`) a parent keeps the box's own text, so it looks like any other item there.

**The accent** (colour.md) is ours unset: the spec's default makes it the brand, so a
[theme](../../../glossary.md#theme) built on ours that changes only `--sf-primary` moves both. What a
person acts on or has picked out is drawn in it: links, current, selected and parent items, the
[targeted](../../../glossary.md#targeted) line, featured, a ticked box, a switch that is on, a drag handle under the pointer and focus
inside the code editor. The brand keeps `sf-variant-primary` and a quote's edge. A switch that is on
has a knob in the accent's [ink](../../../glossary.md#ink) with its icon in the page's colour: an ink
reaches 3:1 on the page, so the page's colour reaches 3:1 on it, whatever the theme.

**Text links** (`a.sf`: every link the editor makes in a page, and a text link on the app's
screens) are the accent's text, underlined, from `a.sf`'s rule in `sf-element`. A link drawn as a
button (`a.sf-button`) has `button.sf`'s look instead. The text link's rule sets its text colour
[part](../../../glossary.md#part) (`text-color`), as a colour's text does, so a [quiet](../../../glossary.md#loudness) link isn't
faded (parts.md, "Text parts"), and any class on the link that sets a colour beats it. A
[theme](../../../glossary.md#theme) that changes `--sf-accent` moves the links' colour with it; to
give links a colour of their own, such as the accent's fill unmixed, it writes its own rule on the
same selector ("Values" says where to read it), scoped to the theme, setting `text-color`.

**A variant on a box** steps up with [loudness](../../../glossary.md#loudness): a
[variant](../../../glossary.md#variant) alone colours the text; `sf-loudness-2` gives it a tint and
a border in that colour, its text in the colour of the text around it; `sf-loudness-3` fills it
solid, with the matching `fg_on_*` text. The loudness-2 shades are solid: the colour mixed into a
base each [theme](../../../glossary.md#theme) picks, so they look the same on any
[surface](../../../glossary.md#surface). Light's base is `--sf-surface-0`, white, as what's raised
is; dark's is the page, `--sf-surface_page`, so a tint sits just below what's raised and the
colour's text on it keeps 4.5:1. One value per [colour role](../../../glossary.md#colour-role)
serves light and dark. Hover and press step each [fill](../../../glossary.md#fill) a little further
without losing it. A floating or contained box keeps its fill (parts.md, "Fill parts"): the tint is
solid, so the page doesn't show through, and a floating tint keeps its
[depth](../../../glossary.md#depth)'s shadow (read through `depth-shadow`). A variant's text
is its text [part](../../../glossary.md#part): a theme that wants a variant alone to leave the text
as it is, such as a featured card with ordinary text, sets that part (parts.md, "Text parts").

**Quiet is a shade of the text around it.** [Quiet](../../../glossary.md#loudness) text, quiet
icons, and hover and press tints (except on a tinted box, or a
[current](../../../glossary.md#current) or [selected](../../../glossary.md#selected) one, which step
up their colour's tint) are made from the text colour where they sit (`currentColor`), not from the
[theme](../../../glossary.md#theme)'s `fg_primary`. So a quiet close button on a solid red box is a
faded version of that box's white text, and on a card a faded version of the card's text. Each box
sets only its own text colour: a solid [fill](../../../glossary.md#fill) its `fg_on_*`, a
[surface](../../../glossary.md#surface) (`sf-depth-*`) the theme's `fg_primary`, so a card inside a
coloured box has normal text again. No rule redefines a theme's [token](../../../glossary.md#token).
Quiet sets the text's [alpha](../../../glossary.md#alpha) rather than a colour (parts.md, "Text
parts"), which a colour's text doesn't read, and hover sets full alpha.

## Edges and corners

**Edges** follow what they're for:

- A field and an `sf-content-frame` at rest: the text colour at 60%. An empty field
  has nothing else to show it's there, so its edge needs 3:1 (light 4.08:1, dark 6.05:1).
- Ordinary buttons and chips: the text colour at 30%, only for looks, as their text marks them out.
- Dividers, boundaries (a border on each side `sf-boundary-*` names), tables, a
  [stuck](../../../glossary.md#stuck) bar's line, and a card's border: the border colour at the
  border's [alpha](../../../glossary.md#alpha), as they only separate. A card has this border only
  when it's [quiet](../../../glossary.md#loudness) or loud, which drop or strengthen its shadow, or
  `sf-variant-alt-1`, which draws it flat; a tinted card's border is in its colour ("Colours", "A
  variant on a box"), and a plain card's edge is its shadow and its shade ("Surfaces").
- A [loud](../../../glossary.md#loudness) button and a loud chip: a faint edge in the colour of its
  own text (`--sf-fg_inverted`), at 40% and 30%. Its [fill](../../../glossary.md#fill) is the text
  colour, so an edge in the text colour would vanish into it. It's the fill's edge
  [part](../../../glossary.md#part), so a loud button floating or contained keeps it, as a tint
  keeps its coloured border (parts.md, "Fill parts").
- A swatch: the border colour at 20%, so a white swatch shows on white.

The [root theme](../../../glossary.md#root-theme)'s border colour is the text colour at 16% in light
(about 1.36:1; 12% reads as washed out on the grey page) and 12% in dark. A faint text colour
darkens or lightens whatever it's on by the same amount, so a line reads alike on the page, a bar, a
menu and a dialog, where a fixed grey vanishes on a menu or is too strong on a bar. A
[theme](../../../glossary.md#theme) can set a fixed colour at full alpha instead.

**Corners**: a button's are `--sf-radius-2` and a chip's `--sf-radius-3`; a chip on a `<button>`
or `<a>` keeps its own over the element's.

## The page's margin and width

The page margin is the `lg` spacing step, 24px, so a layout that is a
[direct child](../../../glossary.md#direct-child) of an [inset](../../../glossary.md#inset) stacks
48px later than its own width would make it, the width of the two margins (responsive.md, "Which box
is the container"). The page width is 80rem.

## A box's context and state

**Full-bleed boxes**: a box flush with the screen's edge on both sides
(`sf-is-edge-left sf-is-edge-right`) is a [full-bleed box](../../../glossary.md#full-bleed-box),
part of the page's [surface](../../../glossary.md#surface) rather than lifted off it, so it has no
shadow; its colour against the page marks it out. One flush on one side only (a side panel) keeps
its shadow, and a [stuck](../../../glossary.md#stuck) bar its stuck shadow.

A box's corners that touch the screen's edge (`sf-is-edge-*`) are square, but a side panel (flush
with the top, the bottom and one side) keeps its [depth](../../../glossary.md#depth)'s corners on
its open side.

**Stuck bars**: a [stuck](../../../glossary.md#stuck) bar (`sf-is-sticky`) gives up its
[depth](../../../glossary.md#depth)'s all-round shadow for a line under it in the border colour and
a soft shadow below (`0 10px 32px -12px`, the [theme](../../../glossary.md#theme)'s shadow colour),
so it lifts off what scrolls under it, a Card the same shade as the bar included. The edge is the
theme's.

**Floating boxes**: the [root theme](../../../glossary.md#root-theme) draws an
[overlay](../../../glossary.md#overlay) (`sf-is-overlay`), a box over content, solid, in its
[depth](../../../glossary.md#depth)'s [surface](../../../glossary.md#surface), with no blur: a
see-through box with a blur behind it is one more look to balance. On hover it keeps its surface,
with the hover tint over it, as the tint alone would let what it floats over show through. A surface
that floats (a depth and `sf-is-overlay` together; neither says it alone) has an edge, as it can sit
over a surface its own colour: a 1px border in the border colour, which takes the place of a box's
own border (a floating button's), so nothing floating has two lines round it; a tint keeps its
coloured one. What floats with no surface of its own (a caption over an image, a
[badge](../../../glossary.md#badge) or [counter](../../../glossary.md#counter) on a box) has none,
nor does a box over the page that doesn't float (a modal, over its backdrop). One contained in
another (the drag handle in the toolbar) has no surface or edge of its own. A drag handle with
nothing in it (`sf-flush`, a table's rows' and columns') is all edge: a bar in the handle's colour,
`--sf-stroke-2` on each side, with a ring as wide in its surface round it in place of a shadow, so it
stays apart from a [targeted](../../../glossary.md#targeted) line it lies on.

**Contained boxes** (`sf-is-contained`) drop their own [surface](../../../glossary.md#surface) and
border, as the box they sit in already sets them apart, but never a
[fill](../../../glossary.md#fill) or a tint's border (parts.md, "Fill parts").

**Selected and targeted**: [selected](../../../glossary.md#selected) draws a tint, as
[current](../../../glossary.md#current) does (parts.md, "Fill parts"), and
[targeted](../../../glossary.md#targeted) draws the line (parts.md, "Line parts"), so an element can
show both.

**Motion**: every length is worked out from the base motion length, 0.2 s, so 0 turns all motion
off.

- What has a hover or pressed look (`sf-on-hover`, `sf-on-active`, in any state) fades its
  background and text colours over the base length, so a hover's tint and its text change together.
  Only it fades: what sits in it follows its colour, as one fading on its own would restart every
  frame and lag behind. What only becomes current or selected changes at once, but for a thumb.
- A thumb (`sf-thumb`) moves and changes colour over the base length: every change of its, however
  its component moves it.
- Something floating (`sf-is-overlay`) fades in as it appears (`sf-is-entering`) and out as it goes
  (`sf-is-leaving`). Floating at the screen's bottom edge, it slides up from below it; down the
  right side (touching the top, right and bottom edges), in from the right. A slide takes 1.5 times
  the base length. Something the browser hides itself (a popover) stays on screen and on top while
  it fades out, where the browser can: WebKit 26 hides it at once.
- The arrows of a frame that scrolls sideways fade over the base length.

Limits: a floating box that doesn't touch the bottom edge only fades, even along one side.

## Scroll areas

A side of a [scroll area](../../../glossary.md#scroll-area) with hidden content fades out over
60px (a mask on the scroll area). A [pinned](../../../glossary.md#pinned) element turns solid, in what its box's content sits on (a
[depth](../../../glossary.md#depth)'s [surface](../../../glossary.md#surface), a
[fill](../../../glossary.md#fill), a code block's background), and casts a shadow onto the content
passing under it. A corner pinned both ways (a table's corner heading) casts its shadow beside it,
and the cells pinned across, sliding under it, cast the one below: so while scrolled both ways,
until the content has scrolled sideways by the corner's width, that shadow is there only where cells
have slid under it. Where the corner's shadows meet
the row's and the column's, they overlap by the shadow's width. A part pinned both ways in a layout
with a gap leaves the gap beside it uncovered while content passes under both its sides. A scroll
area in a frame (`sl-scroll-frame`) that scrolls sideways shows an arrow on the frame's edge. An edge that holds a pinned element drops its fade and
its arrow: the fade would cover the pinned element, which already shows content passing under it.
A scroll area that shows its scrollbars (`sl-scrollbars`) drops its fades on every side: a fade
would fade the scrollbars too, and they already show there's more.

## High contrast

In [high contrast](../../../glossary.md#high-contrast) (docs/design-system/themes/README.md, "High
contrast"), the [glow](../../../glossary.md#glow) round a box at
[loudness](../../../glossary.md#loudness) 2 or 3 that is [current](../../../glossary.md#current) or
[selected](../../../glossary.md#selected) goes, and so do a plain card's and a modal's edges, which
are their shadows and shades. A card with a border ("Edges and corners", "Edges") keeps it.

## A theme built on ours

Theme authors: on this app our [root theme](../../../glossary.md#root-theme) is under every
[theme](../../../glossary.md#theme), so yours is built on it. It follows the spec
(docs/design-system/themes/README.md, "Writing a theme's CSS"), and the root theme's own
[parts](../../../glossary.md#part) as well. The root theme's rules draw many looks from these parts
and always set them, so a theme that changes such a look sets the part, not the CSS property, or
the root theme's value can still show:

- A [bundle](../../../glossary.md#bundle)'s value that a later rule reads, such as a
  [depth](../../../glossary.md#depth)'s surface colour: set its
  [bridge](../../../glossary.md#bridge), which the depth draws from too (parts.md, "Bridges").
- A box's [fill](../../../glossary.md#fill): set its fill part, never `background`; a surface of
  your own sets `base-background-color` (parts.md, "Fill parts").
- A box's text colour or how strongly it shows: set its text part, never `color` (parts.md, "Text
  parts").
- Focus shown another way: set the ring's [alpha](../../../glossary.md#alpha) part to 0, never
  `outline` (parts.md, "Keyboard focus").
- A shadow on an element, such as a lift under the pointer: set `own-shadow`, never `box-shadow`,
  or the focus ring past a line takes its place (parts.md, "Keyboard focus").

Some of the root theme's [tokens](../../../glossary.md#token) are set from others, such as the
brand's fill from one of the brand's shades, so a theme that changes one token can move others with
it, unless it sets them too. "Values" shows which.

## Values

Every [token](../../../glossary.md#token)'s value in our
[root theme](../../../glossary.md#root-theme), and in our dark theme where it differs. A value
written as `var(…)` is set from that token, and moves with it. The rules that draw the classes are
in the site's stylesheet, `/styles/sf-system`, layer by layer: a theme author reads there which
selectors their own rule meets.

<!-- begin token values -->

```text
Token                  Light                                                                               Dark, where it differs
--sf-text-xs           0.75rem
--sf-text-sm           0.875rem
--sf-text-base         1rem
--sf-text-lg           1.125rem
--sf-text-xl           1.25rem
--sf-text-2xl          1.5rem
--sf-text-3xl          1.875rem
--sf-text-4xl          2.25rem
--sf-text-5xl          3rem
--sf-text-6xl          3.75rem
--sf-text-7xl          4.5rem
--sf-text-8xl          6rem
--sf-text-9xl          8rem
--sf-leading-none      1
--sf-leading-tight     1.25
--sf-leading-snug      1.375
--sf-leading-normal    1.5
--sf-leading-relaxed   1.625
--sf-leading-loose     2
--sf-tracking-tight    -0.025em
--sf-tracking-normal   0em
--sf-tracking-wide     0.025em
--sf-weight-1          400
--sf-weight-2          500
--sf-weight-3          600
--sf-weight-4          700
--sf-font-1            "Source Sans Pro", "Inter", system-ui, sans-serif
--sf-font-2            "Lora", "Georgia", serif
--sf-font-3            var(--sf-font-1)
--sf-font-mono         "Source Code Pro", "Fira Code", monospace
--sf-spacing-none      0px
--sf-spacing-2xs       0.25rem
--sf-spacing-xs        0.5rem
--sf-spacing-sm        0.75rem
--sf-spacing-md        1rem
--sf-spacing-lg        1.5rem
--sf-spacing-xl        2.5rem
--sf-radius-0          0px
--sf-radius-1          4px
--sf-radius-2          8px
--sf-radius-3          16px
--sf-radius-full       9999px
--sf-stroke-1          1px
--sf-stroke-2          2px
--sf-stroke-3          4px
--sf-shadow-sm         0px 1px 4px 0px rgb(from rgb(var(--sf-shadow)) r g b / var(--sf-shadow-opacity))
--sf-shadow-md         0px 2px 8px 0px rgb(from rgb(var(--sf-shadow)) r g b / var(--sf-shadow-opacity))
--sf-shadow-lg         0px 4px 16px 0px rgb(from rgb(var(--sf-shadow)) r g b / var(--sf-shadow-opacity))
--sf-shadow-xl         0px 8px 24px 0px rgb(from rgb(var(--sf-shadow)) r g b / var(--sf-shadow-opacity))
--sf-blur-sm           6px
--sf-blur-md           8px
--sf-primary-1         242 234 255
--sf-primary-2         230 215 255
--sf-primary-3         217 191 255
--sf-primary-4         200 165 255
--sf-primary-5         178 143 232
--sf-primary-6         156 122 208
--sf-primary-7         130 97 177
--sf-primary-8         105 77 145
--sf-primary-9         84 60 117
--sf-surface-0         255 255 255                                                                         5 10 16
--sf-surface-1         250 250 250                                                                         26 32 40
--sf-surface-2         244 244 245                                                                         40 49 58
--sf-surface-3         228 228 231                                                                         50 59 71
--sf-surface-4         212 212 216                                                                         61 71 83
--sf-surface-5         113 113 122                                                                         93 107 122
--sf-surface-6         82 82 91                                                                            118 133 148
--sf-surface-7         63 63 70                                                                            148 163 177
--sf-surface-8         39 39 42                                                                            183 195 206
--sf-surface-9         24 24 27                                                                            218 226 234
--sf-alpha-1           0.1
--sf-alpha-2           0.2
--sf-alpha-3           0.3
--sf-alpha-4           0.4
--sf-alpha-5           0.5
--sf-alpha-6           0.6
--sf-alpha-7           0.7
--sf-alpha-8           0.8
--sf-alpha-9           0.9
--sf-opacity-1         0.05
--sf-opacity-2         0.15
--sf-opacity-3         0.3
--sf-opacity-4         0.5
--sf-opacity-5         0.7
--sf-opacity-6         0.85
--sf-opacity-7         0.95
--sf-fg_primary        38 40 36                                                                            241 241 241
--sf-fg_inverted       255 255 255                                                                         11 18 26
--sf-surface_page      var(--sf-surface-2)                                                                 var(--sf-surface-1)
--sf-border_color      var(--sf-fg_primary)
--sf-border_alpha      0.16                                                                                0.12
--sf-shadow            0 0 0
--sf-shadow-opacity    0.12                                                                                0.4
--sf-primary           var(--sf-primary-4)
--sf-danger            200 16 58
--sf-warning           245 158 11
--sf-success           34 197 94
--sf-info              37 99 235
--sf-primary_ink       155 47 255                                                                          var(--sf-primary)
--sf-danger_ink        224 0 63                                                                            239 68 68
--sf-warning_ink       214 110 0                                                                           var(--sf-warning)
--sf-success_ink       8 160 72                                                                            var(--sf-success)
--sf-info_ink          28 98 255                                                                           59 130 246
--sf-fg_on_primary     38 40 36
--sf-fg_on_danger      255 255 255
--sf-fg_on_warning     38 40 36
--sf-fg_on_success     38 40 36
--sf-fg_on_info        255 255 255
--sf-accent            var(--sf-primary) (the spec's default)
--sf-accent_ink        var(--sf-primary_ink) (the spec's default)
--sf-fg_on_accent      var(--sf-fg_on_primary) (the spec's default)
--sf-spacing_page      var(--sf-spacing-lg)
--sf-width_page        80rem
--sf-icon_scale        1.5
--sf-motion_duration   0.2s
```

<!-- end token values -->
