---
id: T-083
name: "Only marked elements get the theme's look"
epic: Theme and classes
type: feature
state: done
priority:
created: 2026-12-05
completed: 2026-12-17
related: [T-005, T-006, T-015, T-179, T-185, T-190, T-193, T-194, T-195]
---

**Only marked elements get the theme's look**, as `sf` means: outside the reset, rules need a
class. Exceptions, each with its reason: the page's text (`body`) and the focus ring (every
focusable thing needs it). One list in code of the HTML elements a theme may give a look to
through `sf`, the spec's and not the root theme's: every element with a meaning of its own (`nav`,
`table`, `hr`, a field), whatever a theme draws today, but not the generic boxes (`div`, `span`),
which may wear `sf` or other classes but needn't, and which a theme's rules may still name with a
class (`span.sf-loudness-3`; T-185);
shown beside `sf` on element-markers.md and made from it. Pages follow it: the editor writes `sf`
on every element of a page on the list. Today it misses two the root theme draws: a page's rule
(`hr`) gets the browser's line in the text colour, not `hr.sf`'s, and a table misses `table.sf`'s
smaller text. A validator suggestion where an element on the list lacks `sf`; none for `sf` on an
element off it, which does no harm (owner, 2026-12-16). `a.sf` becomes the theme's link look,
which text links wear (the editor draws it); a link drawn as a button wears a marker of its own,
`sf-button` (agreed in T-179; a link can't sit in a `<button>`: interactive elements don't nest),
and the root theme gives it `button.sf`'s
whole look, the loud fill included (T-185). Today's link-buttons: the home page's call to
action, the nav bar, menu rows. Then element-markers.md's opening ("themes style them with element
selectors") and cascade-layers.md's `sf-element` row follow.

The list goes in the design system, as the spec's. The theme file schema (T-179) then reads it
plus `div` and `span` for the elements a rule may name, instead of the API's safety list, which
has no `div` (owner, 2026-12-16).

## The plan (drafted 2026-12-17, for the owner, then a review)

T-190's switch waits for this (T-190, review finding 1): root.json draws this markup. Each part says
what changes for whoever sees it.

**Narrowed for the MVP** (owner, 2026-12-17, after the second review). Every block in the editor
wears `sf`, so a page holds no bare listed element: the plain list leaves this ticket (T-194, an
idea: whether the editor offers plain elements or leaves them to component designers isn't decided),
and the suggestion the original text asks for moves to the IDE linter (T-006), the one place a
listed element is written bare, by hand. The editor doesn't run it, so it needs no way to skip a
block's inner tags, and no switch (T-193, an idea). The code view keeps standard HTML; showing each
block as one tag of its own is T-195, an idea. The owner items and review findings below keep the
record; those on the plain list and the suggestion's editor side are superseded by this.

**The list.** In the design system, as the spec's: the elements a theme may give a look to through
`sf`. Its names are shown beside `sf` on element-markers.md, made from it (`pnpm docs:lists`). The
theme file schema, the elements list the seed writes (`theme_elements`) and the API's untrusted rule
check (`createClassRule`, called by nothing, which leaves with the old tables in T-190's step 8)
read it plus `div` and `span`; the API's safety list (`HTML_ELEMENTS`) goes. Which elements (owner
item 2): the safety list's 73, chosen as what a theme meaningfully styles (not `script`, `iframe`,
`html`, `body`), less `span`, which joins `div` as a box that needn't wear `sf`. The spec doesn't
trim it to what the editor makes (review 1).

**Pages** (owner items 1 to 3; review 1, 2, 6). Each of today's blocks stays one block and
draws `sf` on its tag as its own look, never saved, copied or shown in the code view, as a list's
and a quote's do today (page-format.md, "Blocks"): paragraphs, lists (the to-do list included) and
their items, a quote, a table, its rows and cells, a rule, a picture; a heading always draws `sf`,
plus its level class unless it has its own; a table always draws `sf`, plus its width when it has no
style of its own; a code block's `pre` already does. A block chooses for the tags it writes inside
itself: the table draws `sf` on its `tbody` through its own view, so a theme can style it; the code
block leaves its `code` bare, part of its look (`pre.sf code`). The to-do item's view draws `sf` on
the tick box and label it draws from its setting. Inline elements (a link, bold, italic,
struck, underlined, inline code) do the same: each mark draws `sf` through a mark view, TipTap 3's
way to draw a mark with markup of its own; inline code's saved `sf` goes, so a page has one way.
Proved in Chrome (2026-12-17): a mark view drawing the mark's own markup (its `toDOM`) plus `sf`, on
all six marks, in an editable and a read-only editor (a visitor's page is one): all wear `sf`; the
saved HTML and a copy don't; typing inside bold and a link, selecting across marks and making the
selection italic behave as without it. A call to action on a page is a link wearing `sf-button`
(written in the code view until T-015 lets the editor set a mark's classes); a written `sf` on a
link is an accepted limit (review 5). The starter pages (the editor's initial and test content) drop
any `sf` the editor now draws.

**Outside pages** (the app's screens, Somefreq's, a component's HTML), as on pages: an element wears
`sf` where it wants the theme's look for that element, and is bare where it doesn't. Today's theme
styles only two bare elements (T-185's mapping: tables, and links in running text), so these change:
the admin tables and the docs pages' tables wear `sf` on the table and its cells; a text link wears
`sf`; the docs pages' renderer writes both, and `code.sf` on inline code only, not a code block's
(review 9). A nav bar's or menu's list stays bare, as `ul.sf` draws markers and an indent. Done by
an agent, file by file.

**Links** (review 3, 7). A text link wears `sf`, the theme's link look; a link drawn as a button
wears `sf sf-button` (vocabulary.ts: `sf-button` beats `sf`, which the link wears too), and a chip
or menu row that is a link wears both beside its marker (`sf sf-button sf-menu-item`), as the marker
refines the button's base look. Today's link-buttons move to it: the home page's call to action, the
nav bar's links, menu rows that are links, AdminView's "Manage pages" and "Manage tags",
CollectionView's "New page" and "Manage", PagePreview's "Edit", Somefreq's map "Directions", and the
contrast checks' fixtures. The agent's rule: every `<a>` or `RouterLink` wearing `sf` with a size,
loudness or `sf-is-*` class is a link-button; it ends on a grep showing none left as `a.sf` alone. A
link that is neither (the footer's GitHub icon) stays bare, as today.

**A content frame** wears `sf-on-focus-within`, which root.json draws (today's theme reads
`:focus-within` itself).

**Today's theme keeps today's look** on the new markup until T-190's switch, as the site draws from
it till then: its link-button rules move from `a.sf` to `a.sf-button`, and its running-text link
rule (`a:where(p *, …)`) becomes `a.sf` (proved in Chrome by the review: four kinds of link look as
today). Its bare table rules stay (they still apply). Measured by the review, these looks change, as
new behaviour (review 2): a rule on a page draws `hr.sf`'s line; a table `table.sf`'s smaller text
(16px to 14px); a to-do item's tick box goes from 13px to 16px in the brand colour (`input.sf`); a
to-do list gains the lists' 24px indent (`ul.sf`). No other rule of today's theme newly applies.
Proof: the screen tests, changing only there; anything else goes to the owner, and anything off in
these looks is the theme's to fix later (owner). T-190's saved stylesheet
(~/cfp-stack-parked/t190-baseline/) is saved again after this, so its comparison runs on this
markup.

**The suggestion**, `prefer-theme-look`, is T-006's (above, "Narrowed for the MVP"): its agreed
name, message, defaults and ways to turn it off are written there. This ticket builds nothing of it.

**Docs, with the code** (review 7): element-markers.md (its opening, "themes style them with element
selectors"; the chip's and menu row's lines, and one sentence: a chip or menu row that is a link
wears `sf sf-button` beside its marker; "the layer that holds rules with only an element selector");
cascade-layers.md (the `sf-element` row and the paragraph after the table);
docs/design-system/themes/README.md (a theme styles an element wearing `sf`, T-185's first review
13, and "a theme's rule for `h2` reaches an `h2`"); changing-the-vocabulary.md's exceptions (a
running-text link and bare cells go, `pre.sf code` stays); page-format.md's "Blocks" (which elements
the editor draws `sf` on, marks included, so inline code's written `sf` goes; a block's inner tags;
a call to action is a link wearing `sf-button`); the root theme's README on running-text links.

**Order of work**, each tried before the next: the list and its page (done); the theme schema, the
seed and the untrusted check reading it (done); the editor's drawn `sf`, blocks (inner tags
included) then marks (done: a mark declares `ownLook` as a block does, drawn through a mark view);
today's theme's link rules with the links' markup (done); the app's tables and text links (done:
docs pages' tables 16px to 14px text, as page tables); the content frame (done); the docs (done); a
review agent (done, below). T-190's saved stylesheet saved again on this markup (2026-12-17).

**Review of the implementation** (2026-12-17;
~/cfp-stack-parked/t083-review/review-3-implementation-2026-12-17.md). Mark views proved in Chrome to
edit as TipTap's own drawing does. Five findings, all settled:

1. Fixed: the contrast checks' text links wear `sf` (bare, they measured plain text).
2. **Agreed** (owner, 2026-12-17): `sf-button`'s cascade order is 5, above `sf` and below the
   markers that refine it (`sf-chip`, `sf-menu-item`); at 10 a chip beat it only by its name.
3. Fixed: three docs lines this made untrue (components README, the glossary's base style,
   page-format.md's list, now examples). The root theme README's loud link-button is root.json's,
   true at T-190's switch.
4. **Agreed** (owner, 2026-12-17): `sf` written on formatting (bold, inline code…), which keeps no
   classes, stays refused, its message saying a page's HTML never needs it. Not given a class
   setting: that would be a second place for looks on text.
5. Fixed: a comment overclaiming which blocks wear `sf`.

Left as they are (owner may revisit): the docs pages' Previous and Next links stay plain text; the
docs pages' lists, quotes and code blocks stay bare (their look would change; not this ticket).

**For the owner, one per message:**

1. **Agreed** (2026-12-17; the plain list and the editor's side superseded: T-194, T-006): today's
   blocks draw `sf`, and a plain list beside the list (above, "Pages"); the suggestion kept, on by
   default, turned off in code by ESLint's ways and in the editor by a site setting (T-193).
2. **Agreed** (2026-12-17): the list is the safety list less `span`; a plain list only, no plain
   table.
3. **Agreed** (2026-12-17): marks draw `sf` through a mark view, never saved, proved in Chrome
   first; proved the same day.
4. **Agreed** (2026-12-17): `prefer-theme-look`.
5. **Agreed** (2026-12-17; superseded: T-194): the plain list is marked, `data-type="plainList"`.

**Review of the plan** (2026-12-17; ~/cfp-stack-parked/t083-review/review-1-plan-2026-12-17.md,
with its Chrome trials). Findings, one by one with the owner:

1. **Agreed** (2026-12-17; the editor's skip superseded: T-006): a block's inner tags are its own
   choice. The review found the suggestion would fire on every table's `tbody` and every code
   block's inner `code`, as a block draws only on its outer tag. The list keeps all 72 (a theme may
   want to style `thead`; the spec doesn't trim itself to the editor). Each block chooses whether
   the tags it writes inside itself (between its outer tag and its content's slot, as TipTap's own
   output gives them) wear `sf`: the table draws it on its `tbody` through its own view, so a theme
   can style it; the code block leaves its `code` bare, part of its look (`pre.sf code`). In the
   editor the suggestion skips a block's inner tags, read from the block's output, not a list of
   ours; outside it, hand-written HTML gets it everywhere. The code view keeps standard HTML
   (`<pre><code>`, `<table><tbody>`), not a tag of our own, so a page's HTML stays what other tools
   read.
2. **Agreed** (2026-12-17): the to-do list wears `sf` like every list, and the to-do item draws it
   on its tick box and label in its own view (a block's look reaches only its outer tag, and TipTap
   draws these inside the item). Measured by the review with today's theme, three looks change
   beyond the rule's line and the table's text: the tick box goes from 13px to 16px and takes the
   brand colour (`input.sf`), and the to-do list gains the lists' 24px indent (`ul.sf`). New
   behaviour, matching the theme's other lists and tick boxes; anything that looks off is the
   theme's to fix later (owner).
3. Written in (a patch on decisions made): today's link-buttons are more than the three groups
   named. Also AdminView ("Manage pages", "Manage tags"), CollectionView ("New page", "Manage"),
   PagePreview's "Edit", Somefreq's map "Directions", and the contrast checks' fixtures
   (client/e2e/root-theme/contrast.spec.ts); a missed one turns into an underlined text link. The
   agent gets the rule (every `<a>` or `RouterLink` wearing `sf` with a size, loudness or `sf-is-*`
   class is a link-button) and ends on a grep showing none left. The editor check expecting a saved
   `<code class="sf">` (client/e2e/editor.spec.ts) changes with inline code.
4. **Agreed** (2026-12-17; superseded: T-194): the plain list is two blocks of its own, a plain list
   (`ul`, or `ol` by a setting chosen when it's inserted) and a plain list item holding any blocks;
   its markup is read before a list's; no list type, so the list buttons, Change Type and the list
   keys (Enter, Tab) never touch it. As plain as possible: only the reset, no spacing between its
   items or between blocks in an item (the fixed CSS's list-item and flow spacing skip it), so
   whoever builds with it styles it; only the space any block gets from the flow it sits in reaches
   it. Whether such blocks are hidden by default is the owner's, not settled here.
5. **Agreed** (2026-12-17): page-format.md says a call to action on a page is a link wearing
   `sf-button` (with its size or loudness classes), and that a link's `sf` is drawn, never written.
   A written `sf` on a link is an accepted limit: it changes nothing, and nothing flags it till
   T-005's `no-drawn-look`, which needs the page reader to give the rules a mark's classes (noted
   there). Setting a mark's classes in the editor, as the Attributes panel does a block's, is
   T-015's (owner).
6. Written in (a patch): the heading always draws `sf`, plus its level class unless it has its own
   (today it draws nothing then); the table always draws `sf`, plus its width when it has no style
   of its own; the code block's `pre` already wears `sf`, so it isn't new work.
7. **Agreed** (2026-12-17): a chip or menu row that is a link wears `sf sf-button` beside its marker
   (`<a class="sf sf-button sf-menu-item">`): `sf-button` gives the link the button's base look,
   which the marker refines as it does a `<button>`'s. element-markers.md's "How each is worn" says
   so in one sentence. Pages the change makes untrue, for the docs step: element-markers.md (its
   opening, the chip's and menu row's lines, "the layer that holds rules with only an element
   selector"); cascade-layers.md (the `sf-element` row and the paragraph after the table); the
   themes guide's "a theme's rule for `h2` reaches an `h2`"; changing-the-vocabulary.md's exceptions
   (a running-text link and bare cells go, `pre.sf code` stays); the root theme's README on
   running-text links.
8. Written in (a patch): the API's untrusted rule check (`createClassRule`, called by nothing) reads
   the design system's list plus `div` and `span`, as the theme file schema does, when the safety
   list goes; it leaves with the old tables in T-190's step 8.
9. Written in (its first part superseded: T-194) (patches): the suggestion gives one result per
   plain list, naming its items, not one per item; T-006 notes that its linter must take
   `RouterLink` as `<a>`; the docs pages' renderer writes `code.sf` on inline code only, not a code
   block's.

**Second review** (2026-12-17, of the redesigned parts;
~/cfp-stack-parked/t083-review/review-2-redesigned-parts-2026-12-17.md). Proved in Chrome: with
every block wearing `sf` as planned, the only bare listed elements on a page are `table > tbody`,
the code block's `code` and the plain list's; the code view refuses a class on either inner tag; the
plain list parses, writes back, takes keys as a box does, and drops move its items. Findings:

1. **Agreed** (2026-12-17; superseded: T-194): copied plain list items keep their
   `<ul data-type="plainList">` round them, so a paste reads them as the code view does, as a plain
   list. Today the copy code drops the blocks round a copy but a list's (`withoutAround`,
   copyAndPaste.ts), and the marker is on the list, so items copied bare pasted as a bullet list.
   The plain item isn't made a list item for it (that brings Enter's split and a pasted line
   becoming an item).
2. **Agreed** (2026-12-17; the plain list superseded: T-194): no special behaviour, generic and
   predictable (owner). The plain list's only code of its own is one slash-menu entry, which turns
   the line into its first item with TipTap's standard wrap command (`wrapIn`, by `findWrapping`),
   as every slash entry works on the line it's on; Wrap in uses the same command in place of today's
   one-level wrap, so it adds the item layer itself; the plus (Insert) makes one by `createAndFill`,
   as it does every block. Bulleted or numbered is set in the Attributes panel, bulleted to start.
   No toggle: it isn't a list type. docs/editor.md says how items are added (the plus on the list
   adds one at its end; a drag places it).
3. Written in (superseded: T-194) (a patch): the plain list and its item join the blocks that keep
   class, style and id (allowAttributesExtension.ts), as styling it is its purpose; today the code
   view refuses them.
4. Superseded (2026-12-17): how the editor's reader would mark a block's inner tags for the
   suggestion. Raised with the owner, who found it needless complexity; looking at it from the
   suggestion's purpose, the editor draws `sf` on everything it makes, so the suggestion moved to
   the IDE linter (T-006) and the editor doesn't run it ("Narrowed for the MVP").
5. Written into T-006: a code block's `code` inside `pre.sf` is the code block's look (the spec's
   exception), so the linter doesn't flag it.
6. Written in (a patch): the to-do item's tick box and label aren't tags it writes inside itself:
   TipTap's node view draws them from its setting, and the page's HTML holds neither. The item's
   view adds `sf` to them; the reader's skip is only for written inner tags.
