---
kind: spec
for: [theme, component, content, maintainers]
---

# Element markers

An [element marker](../../glossary.md#element-marker) is a class that does what an element does,
for a kind of thing HTML has no element for. HTML has elements for some kinds of thing, such as
`<button>`, `<nav>`, `<table>` and `<mark>`, and [themes](../../glossary.md#theme) style them where
they wear `sf`, with an [element selector](../../glossary.md#element-selector) and `sf`
(`button.sf`). Kinds of thing
UIs often have that HTML lacks (a chip, a tag, a [counter](../../glossary.md#counter)) need a class,
a marker, for themes to style them by. A new marker joins only if it passes the admission test
(changing-the-vocabulary.md, "Admission test").

Each marker and what it names:

<!-- begin class list: sf sf-chip sf-tag sf-status sf-counter sf-badge sf-menu-item sf-button sf-icon sf-single-line sf-text-block sf-code-block sf-cell sf-switch sf-thumb sf-track sf-toast sf-drag-handle sf-swatch sf-avatar sf-field sf-scrim sf-content-frame -->

```text
sf                 Gives an HTML element the theme's look for that element
                   e.g. <button class="sf">
sf-chip            A small item standing for something a person entered, picked or can act on
                   e.g. an entered email address, a filter, a suggestion
sf-tag             A short label, for reading only, naming a category the item belongs to
                   e.g. "Recipe", "Draft guide"
sf-status          A short label, for reading only, saying what state something is in
                   e.g. verified, draft, failed
sf-counter         A short label, for reading only, holding a count
                   e.g. 3 unread, +2 more
sf-badge           A mark with nothing in it, saying there's something to look at; a count is a
                   counter
                   e.g. a new message, an update waiting
sf-menu-item       A row in a menu
                   e.g. a command, a link, a group's heading, a setting, a suggested option
sf-button          A link drawn as a button
                   e.g. a call to action, a link in the nav bar
sf-icon            Its content is one icon or picture, with no text
                   e.g. a close button's cross
sf-single-line     Its content is one line of text
                   e.g. a chip's or a button's label
sf-text-block      A <span> or <div> holding running text, which its element doesn't say
                   e.g. a tooltip's words
sf-code-block      Holds a block of code, which its element doesn't say
                   e.g. a code editor's box
sf-cell            A cell of a table or grid, which its element doesn't say
                   e.g. a code editor's line numbers, a grid's row labels
sf-switch          A control that turns one thing on or off
                   e.g. dark mode
sf-thumb           The part of a track that moves to show its value
                   e.g. a switch's knob, a slider's handle
sf-track           A line a value is shown along, holding its filled part
                   e.g. an upload's progress, storage used
sf-toast           A short message that appears over the page by itself and goes by itself
                   e.g. "Saved", "Couldn't connect"
sf-drag-handle     The part a person grabs to drag its item
sf-swatch          A sample of a colour
                   e.g. a colour to pick, a preview
sf-avatar          Stands for a person or thing by their initials, photo or icon
sf-field           A control a person types in or picks from a list in
                   e.g. a text box, a drop-down list, a text area, a code editor
sf-scrim           Covers the page behind a modal, which can't be used while the modal is open
sf-content-frame   A frame round something a person works in that takes focus inside itself; the
                   frame stands for it, focus included
                   e.g. an editor with a toolbar of its own, an embedded page
```

<!-- end class list -->

`sf` gives these elements the theme's look:

<!-- begin name list: ELEMENTS_WITH_A_THEME_LOOK -->

`a`, `button`, `fieldset`, `form`, `input`, `label`, `legend`, `output`, `progress`, `select`,
`textarea`, `article`, `aside`, `footer`, `header`, `main`, `nav`, `section`, `details`, `dialog`,
`summary`, `caption`, `table`, `tbody`, `td`, `tfoot`, `th`, `thead`, `tr`, `dd`, `dl`, `dt`, `li`,
`menu`, `ol`, `ul`, `audio`, `canvas`, `figcaption`, `figure`, `img`, `picture`, `video`,
`blockquote`, `code`, `h1`, `h2`, `h3`, `h4`, `h5`, `h6`, `hr`, `kbd`, `p`, `pre`, `abbr`, `b`,
`cite`, `del`, `dfn`, `em`, `i`, `ins`, `mark`, `q`, `s`, `small`, `strong`, `sub`, `sup`, `time`,
`u`

<!-- end name list -->

## How each is worn

- A chip, a tag, a status and a [counter](../../glossary.md#counter) are separate markers, so a
  theme can draw them alike or tell them apart. Each is worn with `sf-single-line`. A chip goes on
  any element: on a `<span>` when it can't be pressed, with `sf` on a `<button>`, or with
  `sf sf-button` on an `<a>`.
- A [badge](../../glossary.md#badge) over a box is placed as any
  [placed box](../../glossary.md#placed-box) is (placing-over.md, "A badge or counter on a box"). A
  count there is a counter, not a badge, so counts are styled in one place. A badge keeps the
  theme's size: a row or stack short of room doesn't squash it, as it has no content to hold it
  open.
- A menu row goes with `sf` on a `<button>` or `<summary>`, or with `sf sf-button` on an `<a>` (a
  [compound selector](../../glossary.md#compound-selector) such as `button.sf-menu-item` refines the
  row). It goes without `sf` on a `<label>` or an `<li role="option">`, where the marker's own rules
  are the [base style](../../glossary.md#base-style). How a row sits (it fills its line) is
  arrangement, the menu's component's.
- `sf-icon` is worn by the icon, and by a box holding only an icon or picture. An icon takes the
  room of its text (1em) however large it is drawn (`--sf-icon_scale`), so a box holding one is
  no taller than one holding a line of text.
- `sf-text-block` is for a wrapper whose element doesn't already say it holds text; `<p>`,
  `<blockquote>` and `<li>` don't need it. The theme picks its line height.
- `sf-code-block` is for a box whose element doesn't already say it holds code; `<pre>` doesn't need
  it. With `sf-field`, it's a field for code.
- `sf-cell` is for a cell whose element doesn't already say it's one; `<td>` and `<th>` don't need
  it. Each side of a row is a cell, so cells in a row line up.
- A switch is worn with `sf` on a `<button role="switch">`, whose button rules stay its base
  style. `sf-on-current` marks a switch that's on, and a thumb whose track is on. A thumb may hold
  an icon.
- A track holds one element, its filled part, as wide as its value. Its height and that width are the
  component's, and it cuts the filled part to its corners. The colour of each comes from other
  classes (`sf-boundary` on the track, a background colour on the filled part). A switch draws its
  own track, so it doesn't wear one.
- A toast wears `sf-depth-*`, `sf-is-overlay`, a [loudness](../../glossary.md#loudness), and a
  variant for its kind. A drag handle wears `sf-depth-*` and `sf-is-overlay`, and one with nothing in
  it, a bar along the side of what it moves, `sf-flush` too: how thick it is, is the theme's.
- A swatch's and an avatar's width and height are the component's. An avatar may wear a variant
  for its colour.
- `sf-field` goes with `sf` on an `<input>`, `<select>` or `<textarea>`, and without it on any other
  element a person types in (`contenteditable`), such as a code editor's. A checkbox, radio or range wears `sf` alone.
  A one-line field that marks its hidden sides (`sf-is-overflow-*`) wears it on a box round the `<input>`, and the
  `<input>` is the [scroll area](../../glossary.md#scroll-area) in it (`sl-scroll-x`, with no marker of its own).
- `sf-content-frame` goes on the box round something with parts of its own, which keep their own
  padding, and with `sf-on-focus-within`. A box that is itself typed in is a field (`sf-field`).
- A scrim's place on the screen (fixed, over everything) is the component's.

## A marker on an element

A marker adds to what its element is, and never replaces it. `<button class="sf sf-chip">` wears
both: `button.sf` gives the button's [base style](../../glossary.md#base-style), and the
[compound selector](../../glossary.md#compound-selector) `button.sf-chip` refines what's a chip's
own. A [theme](../../glossary.md#theme) without that compound selector still makes a working button,
as the element's rule is always the base style. A link that is a chip or menu row wears
`sf sf-button` beside its marker (`<a class="sf sf-button sf-menu-item">`): `sf-button` gives it the
button's base style, which the marker refines.

An element the [vocabulary](../../glossary.md#vocabulary) gives no base style (a `<span>`) wears a
marker without the `sf` class, as there's no base style for `sf` to give it: `<span class="sf-tag">`
is styled by the marker's own rules, which are its base style.

## For theme and component authors

**Cascade layers.** Markers are in the [cascade layer](../../glossary.md#cascade-layer) that holds
the elements' looks (`sf-element`, below `sf-bundle`, with `button.sf`), so they act as HTML
elements do: they give a
[base style](../../glossary.md#base-style) that [bundles](../../glossary.md#bundle),
[variants](../../glossary.md#variant) and [state classes](../../glossary.md#state-class) override
predictably, without depending on which rule is written last to settle a tie.

**Menu rows.** A theme that restyles menu rows does it for each element and for the marker alone,
or a label row can differ from the rest, as a chip that can't be pressed can from one that can.

### What a marker carries

Theme authors: a marker's rules set only what's unique to its kind of thing. Everything a chip
shares with any other element (its background, how raised it looks, its size, hover, asking for
less attention) already comes from the [depth](../../glossary.md#depth),
[loudness](../../glossary.md#loudness), size, [variant](../../glossary.md#variant) and
[state classes](../../glossary.md#state-class), and its focus from the theme's rules for keyboard
focus. The marker carries only what's left, which those
classes can't say: the corners the [theme](../../glossary.md#theme) wants for chips (square when its
default is round, or the reverse), a colour of a [counter](../../glossary.md#counter)'s own, or
whatever else the kind of thing still needs once those classes have done their work.

Where a depth on the same element sets a colour, it beats the marker's, as depths are in a later
layer (boxes.md, "A marker's colour on a depth").

### What a marker never carries: arrangement

Whether text wraps, how an element sits among its neighbours, and what makes a box a box
(`display: inline-block`, so a span's padding applies) are the same under every
[theme](../../glossary.md#theme), so a marker's rules never set them. Wrapping is the parent's
layout's (`sl-*`) or the component's; the display that makes a box goes in the
[fixed CSS](../../glossary.md#fixed-css)'s reset.

Why: a theme that could change them would reflow the page.
