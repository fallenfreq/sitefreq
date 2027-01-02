---
kind: app
for: [maintainers]
---

# The editor

How the app's page editor behaves, and why: how a page is saved and where it's shown, the
editor's screen and its top bar, how editing keeps a [block](glossary.md#block)'s settings, the
[tools](glossary.md#tools), the warnings, and the [code view](glossary.md#code-view).

The editor gives content authors their tools, which set `sf-` and `sl-` classes: a block's on the
block (`node.attrs.class`), and text's on a span around it. Component and
[theme](glossary.md#theme) authors' tools are outside the editor.

**A page is saved as TipTap's JSON** (`getJSON()`), made from its written form, the HTML
(docs/design-system/essentials/page-format.md, "A page's HTML").

**Where a page is shown.** The editor, the home page and a page at its own address show a page in the page shell
(`SfPageShell`), so a page is edited as it sits there. A collection's sheet (`StackableSheet`) is
an [inset](glossary.md#inset) whose margin is its padding, so a page there sits on the sheet's
[inset line](glossary.md#inset-line), and its blocks can [bleed](glossary.md#bleed) to the sheet's
edges.

**The home page** is the page at the address `home`, which a page named "Home" gets on its first
save. It's shown at `/`, by the same view as any other page (`PagePreview`), with the same Edit link for an
admin. Until there is one, the home page says "Nothing here yet.", and an admin also sees a link,
Create a page named "Home", that opens a new page in the editor. The editor asks for the name on
the first save, as for any new page. The link doesn't fill it in.

**A page's frame** (docs/sites.md, "Its page frames") has the page margin (`--sf-spacing_page`) above it,
and above and below the page's place in it, as at the page's sides, so a page adds no space above
or below of its own. The editor shows its own bars in place of the frame, and while the
page is editable it scrolls on until its last line sits just below the top bar; that space is the
editor's, not the [theme](glossary.md#theme)'s.

**The editor's screen** is full screen, as page editors' are (WordPress's since 5.4,
Squarespace, Webflow): the page's frame is hidden (the route's `editor` meta), and its
top bar has two rows at every width, so each control is in the same place on a phone and a desktop.
The page's row holds Exit, the page's name, the warnings, Save, [Code view](glossary.md#code-view)
and "⋮"; the [breadcrumbs](glossary.md#breadcrumbs) have the second row to themselves, as wide as
the screen. Exit opens the page the editor was opened from, as a link does, so the
[unsaved-changes prompt](glossary.md#unsaved-changes-prompt) always applies; with none, the home
page. Save shows only to someone who could save. Both editors, the page's and the code view's,
scroll the line being written clear of the bar (`scrollClearOfEditorTopBar.ts`).

The page's row is on the page's [surface](glossary.md#surface) ([depth](glossary.md#depth) 0),
padded by its size; the breadcrumbs' row is a bar (depth 1) dividing it from the page. The page's
Cards (depth 1) scroll under the breadcrumbs' row, which is the same shade: its line and soft
shadow while [stuck](glossary.md#stuck) lift it off them. Depth 2, a level above them, would put
its coloured text on the menu's shade and let the ⋮ menu blend into it.

Exit is an arrow back, not ✕, which reads as closing and throwing away. Where the page's row is at
or below the `xs` [breakpoint](glossary.md#breakpoint) (a phone), the warnings and Code view go
into "⋮", as the site's nav puts its links in a menu, so the name keeps its space whatever the
[theme](glossary.md#theme); "⋮" then wears a [badge](glossary.md#badge) (`SfBadge`). The badge is
its own component, not the menu's, so anything can wear one. It's a dot in the warnings' colour, as
apps put a badge on a "⋮" with something in it; the number is the menu's first item. A
[counter](glossary.md#counter) would grow over the narrow dots of "⋮" once it reached two figures.
The dot sits on the top-end corner, so the page's row is a size up (`sf-size-xs`; the breadcrumbs'
row is `sf-size-2xs`): its padding gives the dot room below the top of the screen, as the theme's
own padding is better than any the bar could add.

Changes not yet saved show as a badge after the page's name, as editors mark an edited document
by its name; Save keeps one [quiet](glossary.md#loudness) look and says how the page stands in
words ("Save", "Saving…", "Saved"), which screen readers hear. A filled Save isn't the sign, and a
coloured badge could read as "saved". The name's box is as wide as the name, and the badge follows
it on its line, centred, a gap after the box, as code editors put an unsaved dot after a file's
name; on the box's corner it would sit on the box's edge. Cmd+S (Ctrl+S) saves too, from anywhere
in the editor; Save stays in the bar for touch screens.

A tool changes a block's settings in place (`updateAttributesAt`), never by writing the block
anew, so a block selected whole stays selected and keeps its other settings; only a change of the
block's kind replaces it. The same goes for a block inside a line of text (an icon, an
[inline node](glossary.md#inline-node)). A lint rule enforces it (`client/eslint.config.js`).

**A block nothing goes in**, such as a nav, is one piece: a press selects it, and no link or button of it
works while its page is written. A component that
holds blocks but has none, as when its only [block](glossary.md#block) was dragged out, shows an Add a block
button (`emptyBlocks.ts`), which puts in an empty paragraph to type in. A plain box shows none: it can be empty on
purpose, as a layer over a picture is.

**The empty paragraph at a page's end** is the editor's, there to type the next block in, so it isn't saved
(`contentToSave.ts`): the editor adds it after a last block that isn't a paragraph each time the page opens.
An empty line after a paragraph is the author's, and is saved.

**Enter keeps a block's classes.** The [block](glossary.md#block) it makes wears the classes of the
block it splits, but not its id, so the line after a heading with an `sf-heading-*` class gets it
too.

**A copy's edges** (`copyAndPaste.ts`): an [inline node](glossary.md#inline-node) at an edge of
the copy, holding some of the copied text, is copied whole, as part of bold text pastes bold; one
holding none of it is left out, as when the cursor was inside its end.

Every kind of [block](glossary.md#block) can be selected whole; none is marked not selectable.
Undo and Redo bring back a block selected whole as one only if its kind is selectable, and the app
selects every kind whole (a click on its frame, a [breadcrumb](glossary.md#breadcrumbs), a drop).

**The tools offer the theme's values only**: the colour tools its colours, Corners its sizes, the
text tools its [text styles](glossary.md#text-style) (docs/design-system/essentials/page-format.md,
"Theme values, or a value of its own"). If any colour at all is ever wanted, it's a tool of its own,
not part of the [theme](glossary.md#theme)'s colour tools. No tool writes an
[inline style](glossary.md#inline-style): a value selected in a tool replaces a value in the
[block](glossary.md#block)'s inline style that would override it, and keeps the rest. A
[token](glossary.md#token) this release deprecates isn't offered, but a block already wearing it
shows it as set, marked "(deprecated)", until another value replaces it: its class still works.
Every tool takes its values from one place (`themeTokensStore.ts`), which decides this for all.

- **Colours**: the tools keep a [theme](glossary.md#theme) colour by its names, the colour's and
  its [alpha](glossary.md#alpha) step's (`primary-5`, `3`), from the class they read to the class
  they write, so nothing is turned into a colour value and read back: a class the theme makes no
  colour for (`sf-color-brand`) is written back as it came, and an alpha step is kept without the
  theme's [tokens](glossary.md#token). Every colour is offered in the colour tools by its own
  name, including one that points at another (the brand, the [inks](glossary.md#ink), the page's
  [surface](glossary.md#surface), the border colour), with classes that read it, so a colour an
  author selects follows a theme that later points it elsewhere. A colour with an alpha of its own
  (`--sf-border_color`'s is `--sf-border_alpha`) is offered at that alpha, which an alpha class
  still changes.
- **Text**: a value selected sets only its own [text style](glossary.md#text-style) and keeps the
  others: a [theme](glossary.md#theme) colour selected over a pasted red shows, and a size selected
  keeps a pasted font. `font` isn't one of the properties text styles set, so selecting a value
  never takes it out: it's taken off in the [code view](glossary.md#code-view). On a selected
  [block](glossary.md#block), the colour tool sets its background; a colour class for all its text
  (docs/design-system/essentials/page-format.md, "Text styles") is written in the
  [Attributes panel](glossary.md#attributes-panel) or the code view.
- **Corners**: the row is "none", then the [theme](glossary.md#theme)'s sizes (`sf-radius-0` …
  `sf-radius-full`). None takes the setting off, so the [block](glossary.md#block)'s corners are
  the theme's for it: a Card's are rounded (8px in the [root theme](glossary.md#root-theme)), a
  paragraph's square, and a theme change reaches them. 0 is square whatever the theme does for the
  block: a Card set to 0 stays square. A corner size in the block's
  [inline style](glossary.md#inline-style) makes the tool say "Not a theme size", as it does for a
  size class the theme doesn't have; selecting a size or none replaces it. The tool doesn't read
  the size's value, so any way of writing one (a single corner, logical corners, oval corners) is
  kept whole, and `0` or a theme size written in the inline style says "Not a theme size" too, as
  the colour tools say of a colour in a block's inline style.
- **Shadow**: the row is "none", then the [theme](glossary.md#theme)'s sizes, and a colour once
  a size is set. A size class the theme doesn't have says "Not a theme size", as in Corners, and
  is kept, with a colour selected for it, until a size selected or none replaces it.

**The editor** runs every validator rule a page can break, on its blocks, their
[inline styles](glossary.md#inline-style) and the inline styles their text and
[inline nodes](glossary.md#inline-node) are written with, after each change. A
[block](glossary.md#block) a rule names wears `sf-is-error` for a
[problem](glossary.md#problem) or `sf-is-warning` for a [suggestion](glossary.md#suggestion), and
a block selected in the editor wears `sf-on-targeted`, so the [theme](glossary.md#theme) draws
both (the [root theme](glossary.md#root-theme)'s: docs/design-system/themes/root-theme/parts.md,
"Line parts"). The editor draws no look of its own, so every theme can make the warnings fit its
look. Its [Attributes panel](glossary.md#attributes-panel) lists the block's warnings above the rows
where most are fixed, with the classes the block wears by itself, which no row shows, so a warning
appears or goes as a change in the class row applies. The [breadcrumbs](glossary.md#breadcrumbs)
show which blocks around the cursor have one, and the top bar's count goes to the next. The
Attributes button, the breadcrumbs and the count each take the colour of the warnings they point
to, as a block's line does: the error colour where a problem is among them, the warning colour
for suggestions alone. Warnings are for the person editing: a save never waits for them or stops
on them, and nothing checks a page on the server when it's saved.

**The code view refuses what isn't the page's form**, and its message names what the page can't
keep, saying what to write where the form has another way:

- an element the page can't read, such as `<section>` or a box written without `data-container`
  ("The page can't read `<section>` in this code.");
- a value a setting can't take, saying what it takes (a Columns block's columns: 2, 3 or 4);
- an attribute, class or style a block or a span doesn't keep, such as a paragraph's `title` or
  a span's `data-*`;
- a comment;
- formatting where it can't go, such as bold in a code block, named by its tag when its words are
  kept ("The page can't keep `<strong>` inside `<code>`.");
- formatting inside formatting that can't hold it, so some of its text came out outside it:
  [text styles](glossary.md#text-style) inside text styles, or inline code inside bold ("… Put
  the looks on one span.", "…: inline code takes no looks." or "…: inline code takes no other
  formatting.");
- a text style on other formatting, saying where it goes: on a span around bold, none on inline
  code (docs/design-system/essentials/page-format.md, "A text style on other formatting").

What it would refuse is marked in the code half a second after typing stops, with a red wavy line where
it is and the same words on hover. An element the page can't read is marked too. A value a setting
can't take stops the reading, so it's the only one marked until it's put right.

**A paste says what it lost.** A paste or drop from another page or app that loses something the
page can't keep says so once it's in, in an info message: "This paste lost `<section>`." (the
first thing, and how many more). It's the [code view](glossary.md#code-view)'s check, which names the same things (a box
around blocks, a level 5 heading, an attribute such as `data-x` or `dir`, a picture written into
its address, a comment), for content read as a paste reads it, at the place it lands. Most of
these the author can't see go, so only a message tells them. It comes after the paste, as Word,
Google Docs and Notion paste without asking: a question before would interrupt the most common way
content arrives, and warnings in the editor never stop the author. Cmd+Z takes the whole paste
back. It's the info colour, not the error colour the code view's refusal is: a paste loses nothing
the author put in on purpose.

Not named: what's written the page's way, meaning the same (`<b>` as bold, `#000000` as
`rgb(0, 0, 0)`, a cell's `align` as `text-align`; plain text, Cmd+Shift+V, is written as the
page's own lines), and what's fitted to the place (lines pasted into a heading become its text).
Nor what a clipboard adds for the program reading it: the editor's
own marker on a copy from the page (`data-pm-slice`), Windows' comments around every copy
(`<!--StartFragment-->`), and a whole document's header as Word writes a copy (`<meta>`,
`<title>`, `<style>`, `<link>`), whose `<style>` rules ProseMirror has already written into each
element's style.

It speaks only of what went in. The check reads beside ProseMirror's own reading of the
clipboard, and the message shows only when the two readings are the same (otherwise the console
says why) and the paste or drop goes in as ProseMirror read it: its change is marked as a paste or
drop, or, for a drop, there's no change at all. So nothing is said for a paste into code (its
plain text, when the clipboard holds any), or one another handler puts in its own way: a VS Code copy as a code
block, a web address over text as a link, a table pasted into a cell or anything over selected
cells (fitted into the table). What ProseMirror's fitting drops is unsaid as well: a table pasted
over fewer selected cells is cut to fit them. A paste or drop that loses all it holds (a picture
written into its address, which TipTap's pictures refuse) puts nothing in, and is said all the
same: ProseMirror marks a paste that changes nothing, and stops a drop that would.

## Saved data in a page

A value of the site's saved data (docs/sites.md, "Its saved data") is written `{{company.phone}}` in a sentence or a
link's address (`tel:{{company.phone}}`), by the names that lead to it, and the page is saved with it so. A visitor
sees the value, as if it had been typed.

- **In the editor it's one piece** showing its value, as an icon is one: a press selects it, and Backspace takes it
  whole. Typing `{{` lists the values a sentence can show. The [code view](glossary.md#code-view) shows it as it's
  written.
- **Text becomes a piece wherever it comes from**: typed, pasted, the [code view](glossary.md#code-view) or a page opened. In code, inline or
  a block, it's plain text, so that's how to write one that isn't filled in.
- **It leads to a text or a number**, never a group or a list, nor into a list, as a list's order changes.
- **A value the data hasn't got,** or that's empty, shows as it's written, with a [problem](glossary.md#problem) on it. A visitor sees
  nothing there, and a link with one in its address, or with an address no link can have, is only its words. One
  written with spaces inside (`{{ company.phone }}`) names nothing, and is a problem too.
- **A copy pasted into a page is still the data,** in code too. Another program gets the value where it takes
  formatting (an email, a document), and `{{company.phone}}` where it takes only plain text.
- **The data is read again on coming back to the tab**, as an entry is often added in another.

Accepted limits: one with part of it in bold is plain text; a name typed between braces already there (`{{}}`) is
taken from its first letter, so it's typed from left to right; and a value goes into an address as it is, not encoded for
what follows a `?`.

## A component's settings

What a [component block](glossary.md#component-block) can be given, such as a Columns block's number of columns, is what its component takes
(docs/sites.md, "Its page components"). Each is set in the [Attributes panel](glossary.md#attributes-panel) or the
[code view](glossary.md#code-view), and the page keeps it as it's written.

- **A list or a group is written as JSON:** `[{ "name": "Al", "role": "Baker" }]`.
- **Any setting can be a value of the saved data,** `{{team}}`, whatever it is; and a setting's text, a list's too,
  can have one in it, as a sentence can: `Call {{company.phone}}`.
- **One that doesn't fit is never refused.** It's a [problem](glossary.md#problem) on the block, with its place ("team,
  item 2 has no role"), and the block shows its usual value instead. In the [code view](glossary.md#code-view) it's marked where it is.
- **A block without a setting it needs isn't shown to visitors,** nor is what's in it. The editor shows a box with its name in
  its place, whose blocks can still be edited.
- **The panel shows each in what suits it,** a list of choices, a number box, a tick box or a text box. A choice, a
  number and a tick box take no saved data there: it's written in the [code view](glossary.md#code-view), and the panel then has a text box,
  as it does for a value that doesn't fit.

## A progress bar

`progress-bar` shows how much of something is done or used, such as money raised or places taken: its `value` out of
its `max` (100 unless it's given one), with a `label` a screen reader announces it by. Its value can be saved data, so the
bar moves when that changes: `<progress-bar value="{{raised}}" max="5000" label="Raised so far">`. It's the bar the app
shows an upload with.

## The code box

Code is written in one kind of box: JSON on the Data page and for a block's list in the
[Attributes panel](glossary.md#attributes-panel), CSS in its Style box, and a page's HTML in the
[code view](glossary.md#code-view).

- **Its lines are numbered,** [pinned](glossary.md#pinned) at the left of the code's [scroll area](glossary.md#scroll-area), a gap apart from the code, and the box keeps
  its size's room. A number stays beside its line when that scrolls or wraps, and is never copied, saved or read out. A press
  before the code puts the cursor at its line's start, and the cursor is kept clear of the numbers as code scrolls under
  them. The code reads left to right on a right-to-left page too, as the numbers are pinned to the left.
- **A long line scrolls, or wraps** with "Wrap long lines", in the box's "⋮" menu or, for the [code view](glossary.md#code-view), the
  editor's. It's one choice for every code box, as it's how someone likes to read code, and that browser
  remembers it.
- **A side with more to scroll to is marked,** for a theme to show. The [Root theme](glossary.md#root-theme) fades it, except on
  the left, where code passes under the numbers: there it draws them solid, covers the gap beside them and casts a shadow
  past it.
- **Its scrollbars show with "Show scrollbars",** in the same menus, in place of the theme's fades, as a Mac shows
  scrollbars only while scrolling. Like wrapping, it's one choice for every code box, which that browser remembers. The
  sideways one is under the last line, as in any code block.
- **It opens in full screen,** and shrinks back by the same button in the same corner, or by Esc, with the code, the cursor
  and Undo as they were. The [code view](glossary.md#code-view) fills the page already.
- **The [code view](glossary.md#code-view)'s code is formatted** as it opens, and by "Format code" in the editor's "⋮" menu, which
  one Undo takes back.
- **On a small screen the [code view](glossary.md#code-view) reaches the screen's edges,** with less room round its code.
- **Its buttons are beside the code,** never over it, and Tab reaches them after it.

## Tables

A table's rows and columns have controls of their own (`client/src/tableControls/`), for the cell under the pointer, else
the cursor's: a handle on the table's edge for its row and for its column, and a + on the edges where one is added at the end.

- **A handle is pressed for its menu, or dragged** to where the line shows. Held at the edge of what can be seen, it scrolls
  the table's own box, or the page.
- **The first row or column is the heading, whatever is moved there,** and its menu turns that on or off.
- **Rows or columns merged together are moved and copied together.** One added inside a merged cell widens it, and one
  deleted narrows it.
- **Several selected together are changed together.**
- **Cells are merged and split from the toolbar,** which shows each only when it can be done. Split, a cell's words stay in the
  first, and the others are new.
- **By the keyboard,** Alt+F10 goes to the row's handle, Tab on to the others, and Esc back to the text.
- **The [block](glossary.md#block)'s own handle moves the whole table,** or a block in a cell, never a row or a cell.

Adding, deleting, moving and copying rows and columns, the headings, and splitting a cell all go through one function that
lays the table out again (`writeLines.ts`) and says which stay, so a picture still uploading into a cell stays in it. Merging is
TipTap's own.

## Adding a picture

The toolbar's picture button, or `/image`, opens a panel beside the toolbar: the picture's
description, or that it's only decoration, then a file, one uploaded before or a web address. A file can be dropped or
pasted into the panel, or into the page itself. The page shows each picture on its way, where it will
go.

- **The browser makes it smaller first** (`client/src/pictures/`), as the server hasn't the time:
  the right way up, at most 2,000 pixels on its longer side, as WebP. It's always written afresh, so
  what a camera hides in a photo, such as where it was taken, is never sent. A GIF is sent as it is,
  to keep its movement.
- **An SVG is sent as it is too**, as it's sharp at any size, with any notes the program that made it
  left in it. It isn't cleaned of scripts: a browser runs none in a picture, and opened by itself, its
  address's policy lets it run nothing and fetch nothing, though a link in it still works
  (`api/src/server/upload.ts`).
- **It goes in with its width and height**, so the page doesn't jump as it loads.
- **A picture on its way isn't in the page** (`pictureUploads.ts`): ProseMirror draws it beside the
  page's [blocks](glossary.md#block), so nothing unfinished is saved, copied or undone. One on
  its way is an unsaved change, and so is one that failed: leaving asks, and the
  [code view](glossary.md#code-view) waits until it's in or taken away. Save waits for one on its way.
  One with nothing sent for 30 seconds fails, and Save goes on without it.
- **A copy of something else that also carries a picture of itself** (a spreadsheet's cells) is pasted
  as what it is.

**The Pictures page** (`/admin/pictures`) shows every picture uploaded, and what uses each: the pages as
they were last saved, as a save records them with the page, in one write (`api/src/domain/pictures.ts`),
and the entries of the site's data whose value holds its address, such as the Logo, read from the data
when it's asked. Files can be dropped anywhere on it; leaving while some are still
being added asks. Taking a picture off a page keeps it there. Deleting is only on that page, and only once
nothing uses it: the database holds to it for pages. A picture in a change nobody has saved, or on another site, isn't
seen. A page keeps its own description of a picture; the Pictures page's is offered the next time.
