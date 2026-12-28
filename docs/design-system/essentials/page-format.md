---
kind: spec
for: [theme, component, content, maintainers]
---

# A page's HTML

A page is written as HTML in one form, whoever writes it: the editor writes it in the
[code view](../../glossary.md#code-view) and when a page is copied, and reads it back; an author
writes it in the code view. The editor reads only this form: HTML written another way isn't
converted into it.

Why: converting another form would mean copying the browser's reading of CSS.

## A page's HTML and a component's file

Content authors: the docs' examples are written as a component's file writes them, and a
component's file may hold any HTML. A page's HTML is narrower: it holds only the editor's
[blocks](../../glossary.md#block), each in its one form, so an example pasted into the
[code view](../../glossary.md#code-view) may need changing first.

- **A box** is a `<div>` block, written `<div data-container>` ("Blocks", below): an example's
  `<div class="sl-stack">` is `<div data-container class="sl-stack">` on a page.
- **An element the editor has no block for**, such as `<section>` or `<button>`, or a heading
  below `<h3>` ("Blocks", below), is refused, and the
  [code view](../../glossary.md#code-view) names an element it can't read.
- **What a block can't keep** is refused too, such as a paragraph's `title` or a comment, and
  the [code view](../../glossary.md#code-view) names the first.
- **A block's own look**, such as a list's `sf`, is drawn by the editor, not written ("Blocks",
  below): an example's `<ul class="sf">` is `<ul>` on a page.
- **[Text styles](../../glossary.md#text-style)** go on one span, outside other formatting ("Text
  styles", below).

## Classes, not values

A value from the [theme](../../glossary.md#theme) is written as classes on the
[block](../../glossary.md#block):

- **A colour** is a colour class, with an [alpha](../../glossary.md#alpha) class beside it for a
  step (`sf-bg-primary-5` + `sf-bg-alpha-3`; the same for `sf-color-*`, `sf-border-*`,
  `sf-shadow-color-*`). A colour class alone draws its colour solid, or at the colour's own alpha
  where it has one (`sf-border-border_color`); an alpha class alone draws nothing. Text's colour is
  one of its [text styles](../../glossary.md#text-style): on a span for some of a block's words, or
  on the block for all of its text ("Text styles", below).
- **A scale step** (`sf-shadow-md`, `sf-radius-2`, `sf-text-xl`) is a single class. Its rule works
  with any [pair properties](../../glossary.md#pair-property) on the
  [block](../../glossary.md#block): `sf-shadow-md` draws its shadow in the colour that an
  `sf-shadow-color-*` class beside it sets.

Class rules sit in [cascade layers](../../glossary.md#cascade-layer), so
[state classes](../../glossary.md#state-class) and the theme's
[compound selectors](../../glossary.md#compound-selector) still apply over them. A block's own
[inline style](../../glossary.md#inline-style), pasted or written in the
[code view](../../glossary.md#code-view), beats every layer, so neither a state class nor a
[theme](../../glossary.md#theme) changes it.

## Theme values, or a value of its own

A page's colours, corner sizes and [text styles](../../glossary.md#text-style) are the
[theme](../../glossary.md#theme)'s: a class names one, and a theme change reaches it. A
[block](../../glossary.md#block)'s own value, in its [inline style](../../glossary.md#inline-style)
or its text's, pasted or written in the [code view](../../glossary.md#code-view), is kept as the
browser reads it and shows over the theme's. The validator points it out as a
[suggestion](../../glossary.md#suggestion) (`prefer-theme-color`, `prefer-theme-radius`,
`prefer-theme-text`). The `font` shorthand, a font, size and line height in one, is a value of its
own too.

Text can wear a theme colour's class and a fixed colour in its inline style together, and the fixed
one shows. The validator's suggestion points that out too, and the page keeps both.

Why: a fixed value is fixed: a theme change doesn't reach it, and a
[state class](../../glossary.md#state-class) can't change it.

## Text styles

A piece of text's [text styles](../../glossary.md#text-style) (a colour and its
[alpha](../../glossary.md#alpha) step, a font, size, line height and letter spacing) go on one span,
each written as its class (`sf-color-danger`, `sf-font-2`) or as a value in the span's
[inline style](../../glossary.md#inline-style) (`color: red`). The page writes one span of text
styles per piece of text: serif text with one red word is three spans side by side.

Why: one span holds all of a piece of text's styles, so text with a colour and a font keeps both.

On a [block](../../glossary.md#block), a colour or text style class (`sf-color-danger`,
`sf-fg_inverted`, `sf-font-2`) styles all the text inside it, as CSS passes a colour or font down
to what's inside: a footer box wearing `sf-color-surface-7` colours each paragraph in it. Anything
inside that sets its own, such as a span of text styles or a link the theme colours, keeps its own.

Formatting and an [inline node](../../glossary.md#inline-node) (a span kept as an element of its
own) are both written as `<span>`, so the page tells them apart as it reads a span, by one rule:
**a span with at least one text style and nothing else on it is formatting; a span with anything
else on it is an inline node**, which keeps all of it.

A text style, for this rule, is a class naming one of the [theme](../../glossary.md#theme)'s values,
read by its whole name, not its prefix (`sf-text-block` isn't a size), or one of the properties text
styles set, in the inline style (`color`, `font-family`, `font-size`, `line-height`,
`letter-spacing`). An alpha step counts only beside a colour class. An id, another class or any
other property in the inline style makes the span an inline node. Classes and inline style are
treated alike, and no marker tells formatting from an inline node. Neither kind of span keeps other
attributes (`title`, `data-*`). So an inline node holding only text styles reads back as formatted
text, looking the same; to stay an inline node it needs a class or id of its own.

Why no marker: it would be on the page only for the editor, and a paste would never carry one.

Limit: text pasted from another page or app always carries more than text styles in its inline
style, so each run is an inline node. Enter inside one does nothing, and bold in its inline style
is taken off in the [code view](../../glossary.md#code-view) or the
[Attributes panel](../../glossary.md#attributes-panel).

**Nested text styles** aren't read as one: the inner span's
[text styles](../../glossary.md#text-style) replace the outer's for its words, even with bold or a
link between, as inline code replaces the formatting round it. So text styles go on one span, and
inline code takes no text styles or other formatting. An
[inline node](../../glossary.md#inline-node) between keeps both: the outer text styles go on the
inline node.

Why: read as one, they'd need CSS's order copied (an inner class beats an outer
[inline style](../../glossary.md#inline-style)).

**A text style on other formatting** (bold, inline code) isn't read: the page keeps one form.
[Text styles](../../glossary.md#text-style) are written outside bold
(`<span class="sf-color-danger"><strong>`), the order the editor writes them; inline code takes
none.

## Icons

An icon on a page is a span with the icon font's class, its text the icon's name in that font:
`<span class="material-symbols-rounded">home</span>`. That class makes it an icon, not one of the
spans above. It's one thing with nothing inside it, so a link or formatting goes round it:
`<a href="/"><span class="material-symbols-rounded">home</span></a>`.

**A screen reader doesn't read an icon**, as its text isn't words for a person ("aspect_ratio").
So an icon beside words that say the same needs nothing more: "Save" with a tick is read as "Save".

**An icon that says something the words don't has a name**, its `aria-label`, read out in its
place: in "use the (icon) toolbar", `<span class="material-symbols-rounded" aria-label="Aspect
ratio">aspect_ratio</span>`. Only an icon keeps one. Without it the sentence has a gap, which only
its author can tell. The validator can tell where there's nothing else to read, as in a link holding
only an icon, and says so (`require-icon-name`).

Its `sf-icon`, what hides it or reads out its name (`aria-hidden`, `role="img"`), and
`translate="no"` are drawn, as a block's own look is ("Blocks", below), so they needn't be written.

## Pictures

**A picture has a description**, its `alt`, which a screen reader reads out in its place: what it
shows, as you'd tell someone who can't see it (`alt="Two loaves on a table by a window"`). A
picture that's only decoration has an empty one (`alt=""`), so it's skipped. With none at all, many
screen readers read out the file's address, so the validator flags it
(`require-picture-description`).

## Blocks

A page renders the same way in the editor and published, so the same rules apply to both. How a
document's [blocks](../../glossary.md#block) sit is [fixed CSS](../../glossary.md#fixed-css) served
with the [theme](../../glossary.md#theme).

**Elements** get the [theme](../../glossary.md#theme)'s look by wearing `sf`, which the editor puts
on every element it makes that `sf` gives a look to (element-markers.md, "Element markers"): each
block's own element, such as `p.sf`, `ol.sf` or `th.sf`, and each mark's, such as `strong.sf` or
`a.sf`. Of the elements a block writes inside itself, a table's `tbody`
wears `sf`, and a code block's `code` doesn't, as it's part of the code block's look
(`pre.sf code`); a to-do item's tick box and its label wear `sf`. Code, inline and a code block,
is drawn with `translate="no"`. A quote wears `sf-depth-1` beside its `sf`, one level above the
page, as a card is. A heading is `<h1>`, `<h2>` or `<h3>`, and wears
its level's `sf-heading-*` beside its `sf` unless it has one of its own. The editor has no `<h4>`
to `<h6>`: the [code view](../../glossary.md#code-view) refuses one, and a paste keeps only its
text.

A [block](../../glossary.md#block)'s or mark's own look, such as a quote's `sf sf-depth-1`, a
heading's level class or a link's `sf`, is drawn, as a component's template draws its own, and is
never one of its settings: it isn't saved, copied or shown in the code view. Nor is what a block
draws from its settings, such as a to-do item's tick box or a table's column list, so a page's HTML
holds each setting once.

**A call to action** on a page is a link wearing `sf-button`, with its size or
[loudness](../../glossary.md#loudness) classes (`<a class="sf-button sf-loudness-3">`), written in
the [code view](../../glossary.md#code-view). Its `sf` is drawn, as every link's is.

**Space between blocks** belongs to [flow containers](../../glossary.md#flow-container): the page
itself, a [component block](../../glossary.md#component-block)'s inner box, a `<div>` block, a
quote, a list item, a to-do item's text and a table cell. In each, every
[block](../../glossary.md#block) after a shown block gets the [theme](../../glossary.md#theme)'s
spacing at the `md` [scale step](../../glossary.md#scale-step) above it, and list items sit `xs`
apart. A block hidden at this width doesn't count (responsive.md, "A hidden block leaves nothing
behind"), nor does a [placed box](../../glossary.md#placed-box) (`sl-over`). Space under a block,
written in its own [inline style](../../glossary.md#inline-style) as no class sets it
(`margin-bottom: var(--sf-spacing-xl)`), merges with the next block's space above, the larger
showing, so it can widen a gap but not narrow it.

**A `<div>` block** is a box with no component, written `<div data-container>`. It holds only
blocks: spans or text written straight inside it go into one paragraph, its one block. So a row of
tag spans in an `sl-cluster` box is one paragraph of [inline nodes](../../glossary.md#inline-node),
which the cluster's gap doesn't space; for each tag to be one of the cluster's items, write each as
a block, such as a `<p>`.

Layouts are the author's choice, not the default: an element wearing a layout that spaces its items
with a gap (layout.md, "One arrangement per box") isn't a
[flow container](../../glossary.md#flow-container), so its gap alone spaces
its children. A box with no such layout, such as a plain `sl-center`, keeps the theme's space
between its blocks.

**Defaults the author can override.** A video fills its width at 16:9, up to 36rem unless it
[bleeds](../../glossary.md#bleed), until an [aspect ratio](../../glossary.md#aspect-ratio) class
(`sl-aspect-*`) or its own [inline style](../../glossary.md#inline-style) says otherwise. A video is
one box, as an image is: its iframe wears its classes, so it bleeds, pins, hides and shows like any
[block](../../glossary.md#block). A video is centred by an `sl-center` around it, with
`max-width: none` in its own inline style; `sl-center` on the video lays out the same, but isn't
the usual way.

**An id is one block's.** A link to an id (`#intro`) goes to the first element that has it.

## For theme and component authors

**Cascade layers.** The space between [blocks](../../glossary.md#block) and the defaults an author
can override are in the lowest [cascade layer](../../glossary.md#cascade-layer) (cascade-layers.md),
so a component rule that sets a block's space above it wins. A theme sets the spacing steps' sizes,
which this space reads, and writes no rules for the space itself. A default is keyed on an attribute
the editor writes on a block but never keeps as one of its settings, such as a video's
`data-youtube-video`.
