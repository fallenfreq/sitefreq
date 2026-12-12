---
kind: open-work
for: [maintainers]
---

# sf/sl System — Open Work

The design system's open work: what isn't done, ideas not yet decided, and known issues that are
still true. The spec is `docs/design-system/README.md`; what was done, and why, is in the commit
messages.

## Current state (resume here)

Next: for the owner to choose.

## Bigger work

- **A review of the whole theme** when the theme editor is built, in place of one for contrast
  on white and the page's surfaces alone, never reviewed as a whole.
- **How a theme reaches a site**, designed with the theme editor. Nothing in the app makes or
  saves a theme yet: themes are rows in the seed, and the theme API only reads. The docs say how
  to write a theme's CSS and leave where it's stored to the app.
- **Component blocks described by their own files.** Today a component block's ID, element name,
  settings (their defaults and choices) and what it holds are typed in the editor's list
  (`editorComponents.ts`), repeating the defaults and choices its Vue file's props already have.
  Instead: the Vue file is the one source, read at build time (`vue-component-meta`, as the
  choices are only TypeScript types) by the editor and by `pnpm docs:lists`; a site's default
  blocks are a list of IDs, as the component store will use. Then a Reference page lists the
  default blocks (each one's name, element, what it's for, settings and what it holds), made from
  that data; its title for the owner.
- **The `--sfx-` parts, the layer order and the author's layout sizes as data**, as the class and
  token lists are. Each part once, with what it says, who sets and reads it, and its group (spec,
  root theme, the fixed CSS's own); each page's table made from it by group, and the guard's
  allowed parts (`test/themeDocs.mjs`) and the reset's registered lists too. A part the theme
  editor comes to use changes its group, not its page (as Node's stability index and API
  Extractor's release tags: one entry, a status on it). The layer order is typed in three places
  (the generator's header, the app's `main.css`, `cascade-layers.md`); only the page's names are
  checked against `main.css`'s, not their order or the header: one list, the header and the page's line made from it, and a check that `main.css`'s
  copy matches, as plain CSS can't import it. The layout sizes an author sets (`--sl-measure`,
  `--sl-min`, `--sl-cols`, `--sl-template`, `--sl-cover-min`): each once, with its meaning and
  default, the layout rules' defaults and `layout.md`'s list made from it.
- **The validator and linter.** Its built rules are listed in
  `docs/design-system/reference/validator-rules.md`, from their code, and planned ones go here; the
  editor runs them (`docs/editor.md`, "The editor"). Planned, each citing the section with its
  reason:
    - `no-alpha-without-colour`: an alpha class (`sf-bg-alpha-3`) with no colour class of its pair
      on the same element (`sf-bg-*`) does nothing, a semantic class beside it included
      (colour.md, "Semantic classes").
    - `no-hide-show-without-layout`: `sl-hide-below-*` or `sl-show-below-*` on an app screen with
      no layout around it: it never hides, and the rules for shown blocks can't tell, so a divide
      line after it is lost. In a page they measure the page wherever the block sits, so this is
      for screens only (responsive.md).
    - `no-drawn-look` (a suggestion; its name for the owner): a class a block's own look already
      draws, typed on the block or brought by a paste (a list's `sf`, a quote's `sf-depth-1`):
      "A list's `sf` is drawn by the editor: it isn't needed." Kept, not refused, as it changes
      nothing. Not a heading's `sf-heading-*`, its own prominence (page-format.md, "Blocks"). It
      pairs with the suggestions for `sf` missing or on the wrong element (Theme and classes,
      "Only marked elements get the theme's look").
    - `no-layout-on-sl-classes` (a theme's rules): a rule that sets layout on an `sl-` class.
      Themes set looks only (layout.md). Nothing holds them to it today: a non-root theme's
      rules are scoped (`@scope`), and a scoped rule beats an unscoped one of equal
      specificity, so a theme rule setting an `sl-` class's layout would win.
    - `valid-selector-shape` (a theme's rules): a selector outside a closed set of shapes, as
      selectors are free text today. The shapes that can't reach through component blocks are
      outside it (docs/design-system/themes/README.md, "Rules are written for the page's HTML").
    - `no-after-particular-block` (a theme's rules): a rule that picks a block right after a
      particular one (`h2 + p`): a block hidden between them still counts, and a theme author
      can't know where pages hide blocks. "After any block" (`* + *`) counts only shown blocks
      (docs/design-system/themes/README.md, "Rules are written for the page's HTML").
    - `require-container-name` (a component's styles): an `@container` query without a name
      (docs/design-system/components/README.md, "Writing a component block").
    - `no-root-height` (a component's styles): a height on the component's root (`height`,
      `block-size`): it fills a row however the page builder aligns the row's blocks
      (docs/design-system/components/README.md, "Writing a component block").
    - `require-cascade-layer` (a component's styles): CSS outside a cascade layer
      (docs/design-system/components/README.md, "Writing a component block").
    - A component's code, each citing docs/design-system/components/README.md, "Writing a component
      block": `one-root-element`, more than one root element, or `inheritAttrs: false`, so the root
      doesn't wear the node's classes; `require-slot-in-root`, `<slot />` that isn't a direct
      child of the root; `no-editor-events-in-emits`, `click`, `pointerdown`, `mousedown`, `copy`,
      `cut` or `paste` in `emits`; `no-collapse-measuring-outside`, a collapsing layout in a
      component with no layout of the component's own around it, so it measures the page around
      the block (a component is checked inside once, when it's made or added; a page reads only
      its root).
    - **A rule's "whose" as a field**: whose CSS a rule reads (a theme's rules, any CSS, a box
      that can hold blocks, a block's own style and its text's, a component's styles) is in its
      description's words. A field would let the editor's lists of which rules run where
      (`pageRules.ts`, typed by hand) be made from the rules.
    - **A citation's link lands on the page's top**, not its section: bold leads get no anchor
      where the docs are read (GitHub, the IDE), so a reader of a rule hunts for its reason and
      comes back. A link to the exact section needs an anchor for each cited section.
    - **`no-width-container` flags a named width container**, which
      docs/design-system/components/README.md, "Avoid containers of your own", allows when one is
      needed.
    - **"Width container" is our word for CSS's container**: the docs move to CSS's terms page by
      page (the theme docs plan, "Clear words"); the rule's name and the code comments that say
      it (`slLayout.ts`, `generateCss.ts`, `shared/layouts.ts`, `SiteNav.vue`) follow, the name
      with the owner's approval.

  Left for later: the two places below. The IDE linter's `valid-heading-class`
  would flag the prompt's label, which wears `sf-heading-2` on purpose (`PromptModal.vue`): the
  rule becomes pages only, or the label changes. Its reader takes a component's classes from the
  component's file, as the editor takes them from its drawn root: those written on its root, and
  one set by a setting (`:class`) only as one that may be set. Whether a component's layout
  classes must be written, not set by a setting, is settled with it.
- **An IDE linter** (later) checks pages, screens and components written in files, with every
  rule that can break there. It's a thin ESLint plugin: its element and CSS rules call the core,
  ESLint's Vue and HTML parsers read the code, and ESLint shows the results and holds the
  settings. The component store runs it when a component is added. It checks code, so nothing
  checks the page as drawn.
- **A theme's save** (later, once there's a theme editor) checks its rules with the rules that
  read CSS, and refuses a selector outside the closed set (`valid-selector-shape`). A candidate:
  a fill's background or a tint's border set directly instead of through its part, as a
  context would then change that fill (parts.md, "Fill parts").
- **The toolbar's context should carry its block's place** (not designed). `ToolbarItemContext`
  holds the block and its depth, but not its position or parent, so the block tools find them
  again with `resolveActivePos` (14 calls in `defaultItemsBlock.ts` and `defaultItemsShared.ts`).
  For an image or another leaf block that lookup lands one level short, and a Proxy fakes the
  answer. Carrying the place once would remove the Proxy. It touches every block tool, so it
  needs its own sign-off and checks.
    - It would also let the toolbar follow a block's own control: while a control inside a block
      has focus, the toolbar could show that block without the cursor moving. The toolbar follows
      only the cursor. Selecting the block while its control has focus doesn't do: typing after
      Shift+Tab back to the page replaces the block. Worth designing with the component store,
      when blocks with controls of their own are common.
- **Names when the component store comes** (decided, not designed). Saved pages keep only a
  block's ID; its name is looked up only where it's shown, in one place (`nodeRegistry.ts`), and
  every place that names a block shows that name. To decide with the store: a `name` on each
  component (the store's planned field) beside the site's alias, and where each shows (two
  components can share an author's name; the alias is unique on the site).
  The picker's rows are told apart by their label (`ToolbarNodePicker.vue`), which two components
  named alike would break: key them by type. A site's alias (the tag the page writes) can't hold
  a `.` or `#`: the validator's page reader reads `my-card.v2` as `my-card` wearing `v2`, as
  hastscript reads a tag as a selector.

## Layout

- **Columns placed straight in an inset stack late.** An inset holding a collapsing layout as
  its own item is the box that layout measures, but the inset's margins are grid tracks, so the
  layout measures wider than the line by both margins. It happens in every inset (the page
  shell, a card, a band), to the Columns block too. There's no one-line fix: no box is as wide
  as the line. Agreed as fine for now; until then, put the columns in a stack
  (responsive.md, "Which box is the container"). The validator's
  `no-collapse-straight-in-columns` leaves it out. `line.spec.ts` has no case for it yet.
  Collapse by a layout's own width (under "Ideas") would fix it too.
- **What stacking layouts measure differs between page content and the app interface**
  (parked). In a page, nothing inside a box sized by its contents (a Cluster's item, a
  box aligned sideways, a floating box aligned sideways) is measured; in the app, only known
  spots are left out and the author gives a box a width
  (`docs/design-system/essentials/responsive.md`, "Responsive layouts"). So one component acts
  differently in each: a dropdown component in a Cluster on a page would stack its panel by the
  page's layout, not its own width; Columns in such a box stack by different boxes in each. A likely
  fix, to measure: one rule for both, "nothing inside a box sized by its contents is measured,
  except inside a popover, laid out on its own", but as worded it would also ignore a box given a
  width inside one, which is the app's way out today (a menu in a box with a width), so it needs
  that kept.
- **Rules that still count hidden blocks.** A picture that is a box's only child
  (`img:only-child`, `slObject.ts`) and a Split's first column with no widths set (`slLayout.ts`)
  still count a block hidden at this width. The drag preview of several blocks (`multiSelect.ts`)
  loses the space after a shown hide/show block (it's brief).
- **Pictures and shapes.**
    - In Chrome, a picture with a shape in a row that stretches stretches to the row's height;
      WebKit keeps the shape.
    - In WebKit, an image set to cover fills a shaped box's whole height, padding included, so a
      plain box grows by its padding and a Card clips the image.
    - In WebKit, a picture with a shape and no fill, as wide as its pixels or narrower than its
      column, ignores the shape (Chrome keeps it).
    - In WebKit, a box with a shape that clips (a Card) holding more than fits keeps its shape and
      cuts the rest off; Chrome grows it to fit, as CSS says to.
    - In WebKit, a picture covering its Card is 32px taller than the Card's inside once loaded.
      Not looked into.
- **A stretched Card in WebKit.** Clicking the empty lower part of a stretched Card in a row puts
  the caret in the next heading instead of selecting the Card.
- **A better way to show and set a block's classes.** The class picker offers only gap, padding,
  radius and collapse; the rest, such as an element marker (`sf-tag`), is typed in the Attributes
  panel or the code view.
- **The `* { transition }` fade** in `main.css` is a look (motion). A theme token would move it
  to the theme: new vocabulary, undecided.
- **Padding as a layout family.** Move padding to an `sl-pad-*` layout family so `sf-flush`
  isn't needed: an image card becomes bare `sf-depth-1`, a padded card `sf-depth-1 sl-pad-md`.

Not yet covered in side margins (side-margins.md):

- **Theme choice.** Whether an element actually goes edge to edge (and when) is decided
  by the component today. Making it a theme decision needs a meaning marker plus a way
  for rules to depend on width.

**Possible fixes (not yet done)** for nested scroll areas (scroll-areas.md, "Caveat — nested
scroll areas"), to be settled in a session of their own:

- _Composable reports pinned edges_ — works in today's browsers. `useScrollOverflow`
  already runs on every scroll area; it can find the pinned elements whose nearest scroll
  area is its own element and report `sf-is-pinned-*` facts on the scroll area alongside
  `sf-is-overflow-*`. Fade and padding rules then compound two classes on one element
  (no `:has()`), and the pinned-element treatment reads a bridge variable that every
  `sl-scroll-*` resets, so the nearest scroll area always wins. Authors bind one class
  object from the composable instead of listing classes. Trade-off: the flush pinned edge
  waits for JS, so a small layout shift on load.
- _CSS scroll-state container queries_ (`container-type: scroll-state`,
  `@container scroll-state(scrollable: right)`) resolve against the nearest scroll area
  natively, removing the caveat and the JS composable. Chrome/Edge only;
  switch once Safari and Firefox ship it. Needs `@container` support in the generator.

## Component blocks

- **A drag across a component block.** The rule, agreed: a drag in from outside
  takes the block whole. Not yet in Chrome: a drag from the text above the interactive block to
  the text below ends as a cursor where it stops (across a Card it takes the Card); WebKit takes
  the block. A check marked expected to fail in Chrome guards it (`componentBlock.spec.ts`).
- **A component block's own parts: known issues.**
    - With an outer block selected, a click on an inner block's heading keeps the outer one
      (`props.selected` is true for blocks inside a selected block).
    - With a block selected through its own text, focus is on its box: the drag handle stops
      following the pointer, and arrows, Enter and Backspace do nothing (Cmd+Z works). In
      Playwright's WebKit, Backspace goes back a page (real Safari doesn't, as far as known).
    - After a click on the block's own text, Select All highlights the whole app page and copy
      takes its text.
    - In Chrome, a drag from the block's own text into its slot or past the block ends with
      nothing highlighted; in WebKit such a drag can highlight from the top of the page.
    - In Chrome, keys pressed within the frame of a click reach the editor before it reads the
      click, in any text: on the demo, which opens with its hero image selected, they replace the
      image. No person types that fast.
    - Arrowing up from the start of a slot inside a stack inside the block lands in the next
      block's slot.
    - Slots keep the editability they were drawn with when an open editor is switched to
      read-only. Published pages are read-only from the start, and the app never switches an open
      editor.
    - Atom components can't be selected by clicking.

## Editor

- **The code view's messages say "looks"** (". Put the looks on one span", ": inline code takes
  no looks", `cantKeep.ts`), where the docs say text styles. For the owner.
- **The code view's refusal names what it can't read, not the right form.** A box pasted as a
  code file writes it (`<div class="sl-bleed">`) gets "The page can't read `<div class="sl-bleed">`
  in this code.", where the rule is a refusal says the page's own form (`<div data-container>`).
  The docs' examples are written as code files, so a page builder meets this.
- **Save turns to the danger variant when a save fails** (`EditorTopBar.vue`), where
  `docs/editor.md` says it keeps one quiet look. Which is meant is for the owner.
- **The top bar wears `sf-is-sticky` all the time** (`EditorTopBar.vue`), so at the page's top,
  with nothing under it, it still shows the pinned look. It should wear it only once content has
  scrolled under it. Small.
- **The collapse tool names the breakpoints without their widths** (xs, sm, md); it could show
  each one's ("sm · 640px"). Once a site can change them, in the theme editor or its settings,
  responsive.md says where.
- **Icons for the table's toolbar buttons**: "+ Row ↑", "Del Col" and the rest are words; icons
  are wanted there instead, if Material has fitting ones.
- **Exit's limits.** It opens the entry before the editor's in the tab's history, so after an
  in-page jump (`#…`) it goes back to the editor itself, and arriving through sign-in (a new
  history) it goes home. Exit to a page's Preview shows its last copy until it's read again. A
  direct load of `/demo/editor` shows the site's header until the editor's code arrives: the
  router reads no meta through a redirect (accepted).
- **To check**: leaving the editor after typing only a new page name didn't ask "Leave without
  saving?" (may be by design).
- **The crumb worked on can stop under the path's fade.** The row scrolls it just into view, at
  its edge, where `sf-is-overflow-*` fades the first 60px. Room as wide as the fade
  (`scroll-padding`) needs the fade's width as a theme value; toolbar rows share it (left for
  now).
- **The style tools' selection checks never apply.** Colour, Font, Aspect, Corners and Shadow
  check how many blocks are selected (`defaultItemsStyle.ts`), but the toolbar hides them whenever
  any is.
- **Picking before the theme's tokens arrive.** They load in the background; picking padding
  before they arrive leaves an empty row and sets no class, even once they come.
- **A video whose address isn't YouTube's** shows nothing: TipTap writes its iframe without the
  address, so a copy has none, and nor does the code view's code, so an edit there loses it. A
  paste or the code view brings one in: the code view's check counts the address as kept, as the
  page reads it (measured).
- **The Font tool's chips are in the theme's token order**, not the slots' (`buildPalette`,
  `fontPalette.ts`): with the test theme, sizes run 2xl … 9xl, base, lg, sm, xl, xs, and line
  heights loose … tight. The slot lists in `shared/textLooks.ts` run smallest first.
- **The cursor inside an icon.** A click just after an icon, or the arrow keys in Chrome, put the
  cursor inside it, at its end (measured). From there, in Chrome, Shift and an arrow move the
  browser's selection but not the editor's, so a copy is the browser's own (its computed styles,
  measured).
- **The code view's check goes by names, not values.** An attribute the page writes with a value
  of its own (a video's `autoplay`, `loop`), or reads but can't take (`<ol start="x">`, written as
  `start="NaN"`; `<td align="justify">`; `<col width="50%">`, read as 50 pixels), isn't refused;
  nor is an option typed into a video's address (`autoplay=1`), which the page writes again its
  own way.
- **A video's address comes back in the page's form.** After an edit in the code view, a
  `youtu.be/…` or `/shorts/…` address is saved as `watch?v=…`: the same video for visitors. A start
  set on a `youtu.be/…` or `/embed/…` address is lost there, as TipTap writes none in those (nor
  did visitors see it).
- **A ticked to-do item selected whole becomes a cursor.** TipTap's own tick writes the item anew
  (`setNodeMarkup`), which the selection doesn't survive; the lint rule can't reach TipTap's own
  writers.
- **`!important` in a style is lost without a word.** The browser drops it when the page reads
  a style (`color: red !important` is saved as `color: red`), and the code view's check goes by
  property names, so it doesn't say (measured).
- **A colour picked over a `background` shorthand doesn't show.** The Colour tool takes out a
  block's own `background-color`, not a `background` holding a colour, which outranks the class
  it adds.
- **The same warning twice on a block.** A block whose own style and whose text both have
  `color: red` lists the same `prefer-theme-color` warning twice.
- **A pasted column list's widths can land on the wrong columns.** TipTap reads a cell's width
  from the `<col>` at the cell's place in its row, not its column, and from any `colgroup > col` in
  its table, an inner table's too (`parseColwidth`, extension-table): after a merged cell, in a
  short first row, in a table in a table. The code view's check goes by names, so it can't tell
  (measured).
- **A table pasted into a cell writes over the cells** from that cell on, and widens the table to
  fit, their text gone (prosemirror-tables' paste, as a spreadsheet's; measured; Undo brings them
  back). Pasted over selected cells, a table is cut to fit them, the rest gone without a word, or
  repeated where they're more (measured).
- **A picture pasted into a code block goes without a word**: a paste into code is its plain
  text.
- **What a paste's fitting drops goes unsaid**: the paste notice speaks only for what was read
  (docs/editor.md, "A paste says what it lost"), not what fitting then cut (a table over fewer
  selected cells). Saying it would mean working out ProseMirror's fitting again beside it, or
  comparing what was read with what landed.
- **A drop can lose its notice to a toolbar field's edit**: dropping HTML dragged from elsewhere
  in the app while a toolbar field holds an unsaved edit saves the edit as the editor takes the
  focus, a change of its own, so the drop's notice is dropped (read in the code, not measured).
  Rare: accepted.
- **A real Word copy isn't measured.** Word's own markup (comments such as
  `<!--[if gte mso 9]>`, `<![if !supportLists]>` in lists, empty `<o:p>`) would be named by the
  paste notice. Measure a real copy; then each kind is one more entry in the list of what a
  clipboard adds (`pasteNotice.ts`).
- **Paste puts blocks where Move wouldn't** (read in the code, not measured): blocks that don't
  fit where they're pasted get ProseMirror's fitting, which can wrap or change them (drop one too,
  but none today: every kind of block fits in every kind of place, measured), where Move puts them beside the nearest block that holds them, or nowhere (`whereBlocksGo`). The line
  splitting at the cursor stays, as in every editor. Only by paste calling Move's rule itself, not
  a second copy of it kept in step. Measure where the two differ first.
- **A table whose first row has fewer cells than the next** gets the missing cell first, not
  last: its text moves a column right (prosemirror-tables' `fixTables`; a shorter later row gets it
  last; measured).
- **The code view, minor.** It sits flush under the top bar. A line break before bare text at the
  top becomes a space when switching back. Keys typed on the page in the moment the code is being
  written (about 0.1s) aren't in the code, and are replaced (undoably) only if the code is then
  edited. With two elements the page doesn't know, the message names the last. A value a setting
  can't take is named, not where it is. Tab could indent (TipTap's `enableTabIndentation`), but
  then Tab wouldn't leave the code view.
- **A sheet's embedded video** stops as the sheet slides away and loads again in the closing
  copy of the page.
- **A table cell's alignment** is also its own `align` attribute: taking `text-align` out of the
  cell's `style` alone leaves it aligned. A cell aligned by its setting alone (pasted as
  `align="center"`, or from a saved page) gets `text-align` in its own style too once copied or
  through the code view.
- **Work on every keystroke.** The scroll hint (`ToolbarScrollHint`) reads where the node path
  sits after every change, which makes the browser lay out the page there and then (1–2 ms a
  letter, the biggest single item; not looked into). Why an arrow press is two changes isn't
  looked into either. TipTap tells everything that reads the editor about each change twice; it's
  TipTap's design.
- **Rule errors read like developer text.** They reach the user with their message, but some
  read like developer text (the class-name check prints its pattern). Rewording them is open.
- **Leaving after the sign-in check.** A Leave that the router-wide sign-in check sends elsewhere
  asks again (read in the code only).
- **The keys after a change in the Attributes panel.** Enter in one of its fields leaves the
  block selected but the keys off the page: Undo and the arrow keys work once you click back in.
- **The handle of a block holding chosen ones.** When the block isn't chosen itself, its handle
  drags the chosen blocks inside it, or itself when there's one (`multiSelect.ts`,
  `buildMultiDragSlice`).
- **The drop line.** ProseMirror's (StarterKit's dropcursor) goes where the pointer is in the
  text, so it can show a different place from where a block lands (a paragraph let go on the top
  of another: the line below it, the block above), and nothing shows that a drop is refused. One
  place for both would be the app's own line (a new class). A drop over an empty Card (its only
  block deleted, or written so in the code view) lands beside it; where the line shows there isn't
  measured.
- **Paste and blocks that don't fit.** Paste fits what's pasted its own way, not checked against
  the drop's cases (`multiSelect.ts`, `whereBlocksGo`): a list item into an item's text, a
  heading at an item's start. Outside a list, a list item selected whole gets a new list around
  it, of the first kind that can hold it, so a numbered item becomes a bullet (ProseMirror's own
  fitting).
- **A block dragged by its handle onto a list item** becomes a second line of the item, under its
  line, where pasted it goes in as copied lines do (a line an item, a list nested):
  the handle has its own placement (`dropBlocks`, `multiSelect.ts`; a fix of its own). A
  picture dragged by itself goes where ProseMirror drops a block, between blocks
  (`dropPoint`): at an item's start, above the list, where pasted it goes in the item Enter makes.
- **An item holding more than one line.** Its second line, copied by its text from inside the
  first, becomes an item of its own when pasted in a list, not a line of the item the first line
  joins (`copyAndPaste.ts`, `putInList`). Pasting at its second line splits the item as Enter
  does, a block copied whole too (kept for now).
- **Sub-items copied from their item's line end.** Ending inside them, only the sub-items are
  copied, and in a list they join it; going on into the next item, the item comes too, and they
  nest under the item pasted at (`copyAndPaste.ts`, `withSubItems`).
- **Styles from another page.** Items copied from a web page in Chrome can bring the browser's own
  inline styles (`style="box-sizing: border-box; …"`), saved on the blocks pasted, and each run of
  its text is a span block holding the computed font, size, colour and background (seen with a
  copy made in the page, not yet with a real site).
- **Alt-copy by hand.** A real Option-drag in macOS Chrome and Safari is unchecked: the handle
  allows only a move (`effectAllowed`, `FloatingDragHandle.vue`), and Playwright's Alt may not
  show what a person gets.
- **What's selected after an Alt-copy of a Card or a to-do item.** The selection across the copy
  (`dropBlocks`, `multiSelect.ts`) becomes a cursor in the next block when the copy's id is taken
  off (`allowAttributesExtension.ts`), so the toolbar follows that block.
- **The toolbar's target with the page or a Card selected whole.** After Ctrl-A the node path
  shows only the page, but the toolbar shows the first block's tools, and a list's buttons change
  only that list. A Card selected whole after a deeper crumb was picked keeps its crumb current,
  while the list tools act on its first list (`resolveDragHandleTargetFromSelection`,
  `dragHandle.ts`).
- **A chosen list that changes kind leaves the choice.** A list chosen with Toggle selection, then
  changed to or from a to-do list by the keys or the slash menu, drops out of the blocks chosen:
  `changedInPlace` (`multiSelect.ts`) doesn't count a list written anew.
- **A span's words in a line made code.** Making the line a code block, or joining it to one with
  Backspace or Delete, deletes a span in it with its words, where bold keeps them: ProseMirror
  deletes an inline node a block can't hold (`clearIncompatible`), and only a patch reaches it.
  Rare, and Undo brings them back (not worth a patch). If it's ever wanted:
  keep all the text, and warn that the span's look and settings go. A span's words aren't always
  words (an icon's are its name).
- **Text selected from code into a line holding bold or a span.** Delete leaves the rest of the
  line a line of its own, where plain text joins the code; typing over it puts the first letter in
  the code and the next in the line. ProseMirror's fitting won't put formatting or a span in code.
- **Backspace after a quote** (TipTap's own) puts the cursor at the end of the line
  joined to the quote's last line, not where they meet. With code last in the quote, a span in the
  line splits it there: the words before it join the code, the rest stay a line in the quote.
- **The slash menu** (`SlashCommands.vue`):
    - **Listen with VoiceOver**, in Chrome and Safari: type `/`, arrow down. Chrome passes the
      highlighted option on (its accessibility tree); what VoiceOver says isn't heard yet. If
      silent, the menu also speaks the highlighted row through `announce()`.
    - **Icons**, as the toolbar's Change Type shows beside the same blocks (SfOptionList's slot).
- **The map demo's place suggestions are placed by hand** (`GoogleAutocomplete.vue`, absolute,
  `z-index: 1`), not by SfPopover as the slash menu is.

## Popovers and browsers

- **A panel that fits nowhere, in WebKit.** Where a panel fits nowhere (a short screen, its
  button mid-screen), WebKit lets it run off the top of the screen where Chrome slides it down,
  as the spec says. It's WebKit's, with or without a fixed bar. `align-self: safe start` stops it
  at the top in WebKit, but then Chrome no longer slides a panel up on a page that doesn't
  scroll, so it's out. In the editor the room past the end brings the panel into view; elsewhere,
  at the very end of a page on a short screen, its top could stay cut off (not tried). Marked
  expected to fail in WebKit (`anchorFallback.spec.ts`).
- **Safari's scroll anchoring in the editor.** Safari 27's anchoring keeps the line being written
  still as late pictures above it load only with a size container somewhere not around the
  editor (any box: the page's end, the top bar, an empty box; one around it, such as `main` or
  `html`, doesn't do). The editor hides the site's nav, which is one, so the page's end is one
  instead (`App.vue`, a workaround; `app.spec.ts`, "the editor opens a stored page where its
  cursor was left", fails without it). Measured in Playwright's WebKit, not real Safari 27. To
  report to WebKit: the app with no container beside the app with an empty one beside the page
  (a bare page didn't show it), and the workaround removed once fixed. Safari
  before 27 has no anchoring: there such a picture pushes the line down. Pictures with a known
  size wouldn't push it in any browser.
- **Report the Safari 26 bug to WebKit:** a box anchored to an unpositioned element in a fixed
  bar is placed as though the bar scrolled with the page (`SfPopover.vue`). It needs the user's
  account.
- **Scroll-frame arrows in documents.** The `sf-is-overflow-*` script runs only in admin lists
  and toolbars, so a scroll frame on a page shows no arrows.
- **Not tried yet:** component blocks on a real phone, in real Safari and in Firefox (on a phone:
  a drag-select from the text above across a Card and a to-do list keeps its handles); the
  toolbar's panels and tooltips in real Safari 26 (an iPhone or iPad on iOS 26 would do); whether
  Safari on an iPhone asks before a tab with unsaved edits closes (believed not); whether a reload
  from script ("This page couldn't load"'s Refresh) asks in a tab behind another.

## Theme and classes

- **A section's theme follows tokens set from others**: a theme on a section that changes a
  token the root theme sets another from (`--sf-primary` from `--sf-primary-4`) leaves that other
  as the root theme worked it out for the page, so the theme sets it too
  (docs/design-system/themes/README.md, "Turning a theme on"). The generator could write the
  root theme's line again on the theme's class wherever the theme changes a token in its value,
  so a section's theme works as the whole site's does; then that paragraph goes.
- **The avatar's box in the reset**: the root theme sets `sf-avatar`'s `display: inline-flex`,
  which makes it a box, as the reset does for the other compact markers (element-markers.md,
  "What a marker never carries: arrangement"). Move that default to the reset; centring the
  initials stays the theme's look.
- **Strengths written as numbers** (colour.md, "Colours and alpha"): the root theme writes 15 as
  numbers of their own (a loud thing's hover at `0.85` and `0.7`, the glow at `0.65` and `0.35`),
  which a theme built on it can't change by its steps. Each becomes an alpha step, one worked out
  from a step, or, where it's one recurring look, a token of its own (names for the owner). Then
  the same check of the components' own CSS.
- **`sf-on-current` marks two things alike**: what's on (a pressed toggle, the page you're on) and
  the highlighted option Enter would pick. A list holding both can't tell them apart. Open:
  whether the highlighted option needs a class of its own.
- **Only marked elements get the theme's look**, as `sf` means: outside the reset, rules need a
  class. Exceptions, each with its reason: the page's text (`body`) and the focus ring (every
  focusable thing needs it). One list in code of the HTML elements a theme may give a look to
  through `sf`, the spec's and not the root theme's: every element with a meaning of its own (`nav`,
  `table`, `hr`, a field), whatever a theme draws today, but not the generic boxes (`div`, `span`);
  shown beside `sf` on element-markers.md and made from it. Pages follow it: the editor writes `sf`
  on every element of a page on the list. Today it misses two the root theme draws: a page's rule
  (`hr`) gets the browser's line in the text colour, not `hr.sf`'s, and a table misses `table.sf`'s
  smaller text. A validator suggestion where an element on the list lacks `sf`, and where `sf` is on
  one off it (a `<div>`). `a.sf` becomes the theme's link look, which text links wear (the editor
  writes it); a link drawn as a button wears a new marker, its name for the owner (a link can't sit
  in a `<button>`: interactive elements don't nest). Today's link-buttons: the home page's call to
  action, the nav bar, menu rows. Then element-markers.md's opening ("themes style them with element
  selectors") and cascade-layers.md's `sf-element` row follow.
- **Are `sf-icon`, `sf-single-line` and `sf-text-block` markers?** They say the content's shape,
  not a kind of thing HTML lacks, which is what an element marker names.
- **The vocabulary's name patterns**: a class's name doesn't tell its kind
  (`sf-bg-fg_primary` is a utility with an underscore; a marker like `sf-menu-item` reads as a
  family and a step). Look at the patterns as a whole; how a scale's steps are named is settled
  (changing-the-vocabulary.md, "Naming a new scale's steps").
- **A theme's export in the W3C design tokens format** (2025.10), for passing a whole theme to
  other tools. It can't hold 7 of our values as they are: a dimension is px or rem only (the 3
  tracking steps are em), a shadow requires a colour (the 4 shadow shapes have none), and the 36
  written colours become fractions of 1.
- **`--sf-shadow-opacity` is one value named like a range step.** The naming rule makes it
  `--sf-shadow_alpha`, a rename of its own, which ends the shadow tool's skipping it as no shadow
  shape (`client/src/config/editor/layoutTokens.ts`).
- **The editor's tools find a range's steps by its name's start** in the theme's values (colours,
  fonts, corners, shadows, room); they could read the spec's ranges (`shared/tokens.ts`). With
  them, the looks text can take (`shared/textLooks.ts`) could take each look's class start and
  the property it sets from the spec, which writes them out again today.
- **Parked: floating boxes see-through with a blur behind.** The root theme draws them solid, as
  a blur is one more look to balance (docs/design-system/themes/root-theme/README.md, "Floating
  boxes").
- **Parked: inks in wide colour** (liked best in the ink mock): light inks as
  colourful as a wide-colour (Display P3) screen allows, as dark's coloured words already are.
  Stored RGB triplets can't hold them; an ink worked out in the browser (`oklch(from …)`) could.
- **Classes that are true but missing** are likely in places: go through the components
  for what each box is (floats, contained, sticky, an edge) against the classes it wears.
  A span or div holding only text says `sf-text-block` (or `sf-single-line`, one line). In a
  page only an inline span with a depth can miss it (boxes hold blocks): a warning there is
  possible, low value so far.
- **Swatches don't tell a screen reader which is picked** (no `aria-pressed`,
  `ColorPicker.vue`).
- **The switch looks rough in high contrast when off:** Chrome puts a plate behind its icons,
  so the knob reads as a ring round a square (on, the app's rules draw it, plateless). See how
  other design systems' switches look there.
- **`sf-on-*` state rules.** `sf-on-hover` has no border channel yet. `sf-on-focus` and
  `sf-on-dragging` have no bare rule, only with a field and a drag handle.
- **Controls in one bar aren't quite one height.** A control's height is what it holds plus its
  size's padding, so words are one line (`sf-single-line`) and icons 1em. Left in the editor's
  page row (measured): the page's name is 38px to the buttons' 34, as a browser keeps a
  text field's line at the font's own height (about 20px) whatever `line-height` says; the theme
  could give fields less padding at each size. Every `SfButton` could wear `sf-single-line`, as
  its words never wrap, but for the block picker's and the Attributes panel's rows, which wrap.
- **A button in a page holding only an icon isn't checked for `sf-icon`.** The app's components
  put it on (`SfIconButton`, `ToolbarButton`'s `icon`, the nav); an author's button without it
  is wider than tall. CSS can't see text, the validator can: a warning could say so.
- **An icon's line is drawn larger with it.** Icons are drawn `--sf-icon_scale` times their room
  (`scale`), so a warned or picked icon in a page has its line 1.5 times as thick and as far out as
  other blocks' (not shown in the editor).
- **Icon libraries and components** (to know before adding icons from other libraries).
  Material Symbols is the one set (the whole font, self-hosted); Font Awesome
  is left only for the footer's GitHub logo (`BasicFooter.vue`, `FontAwesomeIcon` and its brand
  icons). Icons are drawn four ways: `SfIcon` (the app's own names, each mapped to a Material
  name, so a name's source could change: the idea of one component for any library),
  `MaterialIcon` (any Material name: the nav, toolbar, switch, scroll hint), a span with the font's
  class (page content), and `FontAwesomeIcon` directly (the footer). An icon from another library
  would go through `SfIcon`, a name mapping to a Material name or an SVG; only the font's setup
  (`material-symbols.css`) reads `--sf-icon_scale`, so an SVG would also need drawing larger, and
  `SfIcon` and `MaterialIcon` might become one.
- **Tags and status with no fill keep their padding.** A counter has padding only with a fill;
  whether an unfilled tag or status should lose it too is open.
- **"⋮"'s badge is for sight only.** Where the row is narrow, the warnings are in "⋮" and its
  badge shows how many, but its name stays "Editor actions": a name can't follow the row's width.
  A screen reader finds the warnings by opening the menu.
- **The editor's page name sizes itself with its own CSS** (`EditorTopBar.vue`): the row's free
  room, a box as wide as the name (a hidden copy it takes the size of), and cut short past the
  room. Look at saying this with sf/sl classes instead (overflow, scroll and single-line classes
  exist), or whether a class is missing.
- **Raw tokens in component CSS.** A few components still read colour tokens directly
  (`rgb(var(--sf-…))`), the escape hatch. Move each to vocabulary classes (`sf-variant-*`,
  `sf-on-*`, `sf-depth-*`) once the right class exists, one component at a time; not to utility
  classes, which are for content authors.

## Small clean-ups

- Five components keep CSS outside `@layer ui`, against docs/design-system/components/README.md,
  "Writing a component block": `BasicCard.vue`, `MaterialIcon.vue`, `ToolbarColorControl.vue` and
  `AdminCollectionsView.vue` (small scoped rules), and `TiptapEditor.vue`'s unscoped editing-area
  styles, which need a check in the editor that they still apply once in the layer.
- A glossary term no page links to isn't flagged: a test for it, agreed, once every page that
  takes glossary links has them (`GLOSSARY_LINKED`, `eslint.config.js`).
- **A flaky check:** "the editor opens a stored page where its cursor was left" (`app.spec.ts`)
  is 1–2px out about 1 run in 100. Likely the font arriving late: the bar grows
  88→90px then, and `openSeeded`'s `document.fonts.ready` can resolve before a box asks for its
  font (`fontLoaded` in `helpers.ts` waits for one box's).
- **A racing check:** "a picker taller than its limit fades where there is more"
  (`editor.spec.ts`) reads the fade the moment the picker's first row shows, but a script turns
  the fade on after layout, about a frame later (measured). It failed 4 in 5 in Chrome
  on a slowed Mac (8% battery), never on mains power. Fix: wait for it (`expect.poll`), as the
  check's "the fade moved" does.
- **Docs claims not yet tried in a browser:** `sl-squeeze` keeping icons' and controls' size
  (scroll-areas.md); text pasted from another app always carrying more than text styles, and
  Enter inside an inline node doing nothing (page-format.md); Components' measured root heights
  and the Columns-in-a-Split widths; a Columns or Split block also given `--sl-cols` or
  `--sl-template` in its inline style.
- Checks of the root theme's own look (not behaviour every theme keeps) go in
  `client/e2e/root-theme/`, which the test theme's runs skip (client/README.md, "Checks"). Sort
  the existing checks into it.
- `AdminList.vue` draws its own loading, failed and empty messages rather than using
  `SfStatusDisplay`, so the same display is written twice.
- `PromptModal.vue` and `StackableSheet.vue` say `sl-align-x-*` is grid-only; they could now use
  `sl-align-x-end`.
- `LayoutColumns.vue` and `LayoutSplit.vue` write their `align` (up and down) as an inline style,
  not a class.
- The editor's list of components (`editorComponents.ts`) writes each component's settings and
  their defaults again (a Stack's `align`, `'stretch'`, is in `LayoutStack.vue` too). A built
  component keeps its settings and their defaults as data (compiled), so the list
  could take them from the component; the choices a setting offers are only in its type.
- The component preview is kept for now, likely to be dropped; three of its stories show errors.
- Font's and Aspect's panels write the same "none + choices" row that `ToolbarSizeChips.vue`
  holds for Shadow and Corners; their chips carry a title or a font, so the row would take them.
- Shadow lights "none" for a shadow class the theme has no size for, where Corners says "Not a
  theme size" (`ToolbarShadowControl.vue`, `readShape`).
- The theme seed's text tokens (`api/src/domain/seed.ts`) write the slots `shared/textLooks.ts`
  lists again.
- A chip's "chosen" shows only in its look (`SfChip`'s `selected`): a screen reader can't hear
  which size or font is chosen, nor can a check ask for it by role.
- The fixed reset (`reset.ts`) registers all the `--sfx-` parts, our root theme's own among
  them, so every site gets them whatever its root theme. Harmless on another root, but they're
  our root theme's code in the layer every site shares; they belong with the root theme.

## Ideas, not decided

- **Whether a theme picks the editor's layout sizes.** The Centre block's widths (20 to 48rem),
  the Split block's ratios and the Cover block's compact height (20rem, typed again on several
  of the app's screens) are values the app picked, in the editor's code. Whether they become a
  theme's, as spacing is, is undecided.
- **A table extension in place of TipTap's own** (prosemirror-tables underneath), which the owner
  would like to change to some time; which one isn't chosen. Its paste fits anything into selected
  cells and writes a table over cells, without marking the change as a paste, so the paste notice
  can't speak for it (Editor, above).
- **A class for one corner** (docs/editor.md, "Corners") waits until someone needs one: adding
  it later changes nothing stored.
- **The system on its own.** The owner may make the repository private and split the system (the
  editor, the design system) from the site, versioned, to build other sites with it; whether it
  stays open source is open.

- **A theme says which root theme it's built on.** A site can swap its root
  theme, and a theme built on ours relies on its `--sfx-` parts, so on another root it breaks
  quietly. Nothing records the pairing today (`isRoot` is only a flag). WordPress's child themes
  name their parent (`Template:`), and the site refuses a child without it.

- **A prefix for each group of `--sfx-` parts.** They fall in three groups
  (`docs/README.md`, "The design system's docs"): read by the app from any root
  theme, kept to itself by the fixed CSS, and our root theme's own. One prefix hides which.

- **Pressing clears the hover look.** With a mouse, pressing would show the
  box as at rest, so a click shows as a change, and dark's red and blue pressed on a menu or modal
  (4.07, 3.82:1) would pass. Simple with a mouse: hover's pseudo-class becomes "over and not
  pressed", and the pressed rules go. Touch has no hover, so a tap would show nothing: it needs
  the tint while pressed instead, and hover looks only where hover exists (which also ends the
  tint that stays after a tap). The stylesheet builder writes each rule for every device today.
  Rejected: a pressed tint in the page's colour (gone on the page, faint grey or darker elsewhere).
- **A box says what it has; later rules read it** (a pattern for theme authors and the theme
  editor). The line parts and the fill part (`docs/design-system/themes/root-theme/parts.md`, "Fill
  parts") are this already. Rules that undo a later layer and put it back could follow it:
  `sf-is-contained × sf-boundary-right` (the separator contained clears), hover and pressed ×
  variant (a theme's fill gives way to the root's colours on hover; words are text parts),
  the three-side panels' corners (already read `--sfx-depth-radius`), and a contained field typed
  in, which restates the field's surface and edge (one place to change, both
  follow). Today they share tokens only, so a theme that rewrites the `sf-field` rule leaves the
  typed-in look behind.
- **A loud Save again.** The editor's Save is quiet; a contained box (the bar it sits in) keeps
  its fill, so a loud Save would keep it.
- **A Badge block for page builders**, wrapping what it marks with the mark on its corner, as
  `SfBadge` does in the app's screens. By hand today: the block and a mark in a plain block
  (`docs/design-system/essentials/placing-over.md`, "Placing a box over another").
- **Moving a placed mark by an amount, for page builders** (parked until a page needs it).
  Component creators use `translate` (`docs/design-system/essentials/placing-over.md`, "Placing a
  box over another"); page builders have the nine spots only, with no class for an amount.
- **A picture behind words** (a hero image). `sl-over` can't: a placed box is drawn over the
  box's content, and a placed picture keeps its own size (parked).
- **Bigger controls on a touch screen.** The editor's controls are the toolbar's size, `xs`
  (34–44px in the bar): above WCAG's 24px least, below the 44–48px Apple and Google give a touch
  (a question of its own).
- **Saying a page is open somewhere else**, as WordPress's post lock does ("being edited by…",
  with Take over), for when several people edit. It would sit on top of the version and key a
  save is taken by, not replace them: a lock can be taken over or go stale, and a lost answer
  still needs the key.
- **A Card with no layout framing a picture** (a feature). Today a Card that
  frames a picture takes a layout, such as Stack, and the validator says so
  (`require-picture-size`): its blocks are in a box of its own, which the fill doesn't reach
  (measured in Chrome: 720px, then 1241px with a square picture).
- **Collapse by a layout's own width.** Layouts that work out their columns from their own width
  (`docs/design-system/maintainers/references.md`, "Layouts that switch by their own width") would
  stack without a container query. Plain blocks and component blocks would stack alike, bleeding or
  not, and most of the collapse layer's measuring boxes would go (boxes sized by their content, the
  popover exceptions). It must keep `sl-row` (so the grid version, not flex), gaps, and container
  queries for hide and show. Grid maths alone gives only equal columns and can't express a split.
- **Layout blocks without a stepped-aside box** (deferred). A layout block's content
  box steps aside (`display: contents`) so its blocks are the layout's items. Putting the layout
  class on the content box itself would need each layout component to render TipTap's content
  element as its root. Layout blocks stay Vue node views: as plain one-box nodes there would be
  two kinds of block, and clicking beside a block's content would no longer select it.
- **Picking a shell per page.** Every page sits in the page shell today; a choice per page comes
  later (agreed).
- **Seed on deploy,** right after migrations, once migrations run on deploy (today both are run
  by hand). Only when the seed version changes, and not once themes are edited live: a seed
  replaces the whole design.
- **A code block's language outside the editor**: later, not now.
- **Showing that a page is on its way.** A move to a page that waits (for sign-in to be known, or
  a page's code to load) shows nothing until it lands: up to 30 seconds when the server doesn't
  answer. Sites often show a thin bar along the top meanwhile.
- **Asking who's signed in again on returning to the tab,** so a check that failed at startup
  isn't left showing the signed-out site until a page that needs sign-in opens (as NextAuth
  does). Parked.
- **Settings for every selected block** (after the MVP). With blocks selected,
  the toolbar's settings would change all of them, as in Notion, Google Docs or Figma; today it
  shows none. To decide: which settings show (only those every selected block has), how
  differing values show ("mixed"), and how the class row works when the classes differ. Each
  block already changes in place (`multiSelect.ts`).
- **Pages readable offline** (later). A service worker, as `vite-plugin-pwa`
  sets one up, keeping the site's code and the server's answers for public pages (the network
  first, the last copy offline), never signed-in data. A first version, keeping only the code,
  with a new-version toast, is parked: the plugin's prompt mode, as its
  auto-update mode deletes the old version's files under open tabs; as the plugin does, its
  Refresh reloads every open tab, losing unsaved edits in them. Installing as an app needs only a
  manifest and icons (192 and 512 px), no service worker.
- **Room past the end on every page** while a panel is open, if a panel at a page's very end
  needs it. Closing it after scrolling into the room would jump the page back.
- **Keeping HTML comments written in the code view,** which refuses them for now (not
  now).
- **Enter splits a span block in two** (a feature for later): today Enter
  inside one does nothing, which matters most for text pasted from another page or app, each run
  of it a span block.
- **A converter for pasted HTML** (later, with or after the paste warnings):
  other sources' forms into the page's own before the editor reads them (ProseMirror's
  `transformPastedHTML`), so the reading rules see only the page's form. A Docs or Word run's
  colour, font and size as looks, `font-weight: 700` as bold, nested styled spans flattened.
  Narrow and measured from real copies, or a paste-cleaning library: flattening nested styles
  copies CSS's cascade. Never in the code view, where the author's code is refused with what to
  write instead, not rewritten.
- **Keeping a style the page turns into a mark** (`font-weight: bold` on `<em>`), which the code
  view refuses for now.
- **Tick boxes and column widths in a copy to another app.** A copy has neither, as a block's HTML
  holds each setting once and its view draws them (later).
- **The validator's warnings underlined in the code view** as you type (later;
  they show on the blocks once you leave it). Tried: Lezer's HTML parser (`@lezer/html`, 5 KB)
  finds each start tag a browser would also start (`<` and a letter); a numbered attribute goes in
  each, in a copy, read with `cantKeep.ts`'s reading, which ties each block to its element.
  ProseMirror's `findPositions` won't do (it misses a picture at a paragraph's start, and is slow
  with many spots); Prettier's reader refuses half-typed code. A check takes about 10 ms at 544
  lines, 44 at 2,173, mostly readings leaving already does; one read could serve them all.

## For the docs

Examples worth keeping for page builders and component makers:

- **Don't centre the items of an inset that holds a page.** The page shrinks to its margins
  (48px). Centre the other items in a layout of their own; `page-content` is TipTap's mount box:

    ```html
    <!-- The page is 48px wide -->
    <div class="sl-inset sl-align-x-center">
    	<h1>A title</h1>
    	<div class="page-content">…</div>
    </div>

    <!-- The title is centred, the page full width -->
    <div class="sl-inset">
    	<div class="sl-stack sl-align-x-center"><h1>A title</h1></div>
    	<div class="page-content">…</div>
    </div>
    ```
