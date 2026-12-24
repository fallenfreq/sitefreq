---
id: T-223
name: 'A page that shows every state a theme draws'
epic: 'Theme and classes'
type: feature
state: done
priority:
created: 2026-12-22
completed: 2026-12-23
related: [T-180, T-182, T-188, T-192, T-226]
---

## Who it's for and the problem

A theme maker, starting with Somefreq's own theme (T-192), can't see what a theme draws for each
state without hunting through pages. Two kinds of fault slip through:

- **Contrast**: text below the system's ratios on some surface.
- **Clashes**: two states that look the same. Mocking T-192 (2026-12-22) gave "turned off" and
  focus a dashed line, which is Root's error line; both passed contrast. Only seeing the states side
  by side caught it.

## What it should do

An admin page that draws the real thing, for whatever themes are on:

- **Real classes and the real stylesheet**, not a mock. The elements, states and contexts come from
  the design system's vocabulary, so a new class shows up without anyone adding it.
- **Every state side by side, per kind of element** (button, chip, field, menu item, card…): at
  rest, every state and context the vocabulary has, and keyboard focus, in each colour role and
  loudness, on each surface. The error and warning line goes on any box, so it's shown on each kind.
- **States together**: every pair the classes let meet, such as error with focus (the focus ring
  drawn past the line), chosen with hover, turned off with an error. Not only those known pages
  use: a theme also serves pages nobody here can see (as T-188 decided).
- **Contrast numbers** for text, from a standard accessibility checker run on the page, not our
  own sums.

The page shows; spotting a clash is by eye. It doesn't add checks of its own (owner, 2026-12-22:
tools for checking accessibility already exist; what matters is what the page shows). It's the
first piece of the theme editor (T-188 is a later one).

## Plan (draft 4, 2026-12-22)

Draft 2 (after review 1, `~/cfp-stack-parked/t223-review/`) added flags, a list of shared looks and
contrast sums of our own; the owner cut them as over-engineered, so the plan is what the page shows
plus axe-core. Review 2 (same folder) checked draft 3; its fixes are in this draft.

**Names (owner, 2026-12-22):** the page at `/admin/themes/states`, titled "Theme states", its view
`views/admin/themes/ThemeStatesView.vue`; the theme editor's later pages go under `/admin/themes/`
and that folder. The admin page links to it beside "Manage pages" and "Manage tags"; `/admin/themes` itself
comes with the editor's second page, and the link then moves there. Admins only, like the other
admin pages. It's the platform's (in `client/`), shown for whatever themes are on; the dark switch and theme order work on it as on any
page.

**Words used below.** "Chosen" is `sf-on-selected`; "turned off" is both `sf-on-disabled` (the
browser has disabled it) and `sf-is-disabled` (out of action here), each its own column.

**1. Rows.** A sample per element marker (`button.sf.sf-button`, `input.sf.sf-field`, a menu item
in a menu…), written by hand as the vocabulary doesn't say which element each goes on, plus each
element of the design system's list of elements a theme can style (`ELEMENTS_WITH_A_THEME_LOOK`)
wearing `sf`, plus a box (`sf-depth-1`). Each sample is written with what it needs to be drawn and
measured: its parent where it needs one (`li` in a list, table parts in a table, `summary` in
`details`), a few words of text, and controls or content where the browser hides it otherwise
(`audio`); a `dialog` is drawn open in place, not floating. The element samples are a record typed
by `ELEMENTS_WITH_A_THEME_LOOK` (a missing one fails the typecheck); the marker samples, by the
markers' names if the vocabulary types them, else a check compares them with it both ways. `sf`
itself is the marker the element rows stand for.

**2. Columns.** At rest, then each state (`sf-on-`) and context (`sf-is-`, `sf-flush`) in the
vocabulary's order (a new class is a new column), then keyboard focus last. Every cell wears
`sf-on-hover`, `sf-on-active` and `sf-on-focus-within`, as an author's element does to take part in
those states; a column adds only its own class. A state with no pseudo-class (chosen, current,
targeted, ancestor, dragging) and the contexts show by their class alone. `sf-on-disabled` is the real `disabled` attribute, on HTML's form controls only; elsewhere
the cell is empty.

**3. Forcing hover, pressed and focus, in the admin's tab only.** The stylesheet writes a state's
class and its pseudo-class together (`.sf-on-hover:hover`), so the class alone draws nothing, and
keyboard focus has only `:focus-visible`; a pointer or focus is on one element at a time. As
Storybook's pseudo-states add-on does, the page rewrites, in the browser's copy of the site
stylesheet (`/styles/sf-system`), each rule
holding `:hover`, `:active`, `:focus-within` or `:focus-visible`: `:hover` becomes
`:is(:hover, .x-hover)`, and so on. Nothing stored changes. The rule stays where it was and weighs
the same, so it ranks as before, inside `@layer` and `@scope` too, and real hover still works (shown
in Chrome and WebKit, 2026-12-22). The rewritten rules are left in place on leaving, which is
harmless. The admin's rebuild swaps the stylesheet's link without an event, often just after the
app starts, so the page watches for a new link and rewrites it once loaded, then measures again
(6). The forced classes follow what real states bring: pressed is hover too; hover and pressed hold
on ancestors; keyboard focus makes focus-within true on the element and its ancestors, which is
how the focus-within column is forced. A focused field also shows a text cursor, which a forced
cell can't, so that cell says so.

**4. Colour role, loudness, surface.** Pickers for the colour role (variant) and loudness; the grid
drawn on each depth's surface (0 to 3).

**5. States together.** One element at a time, picked on the page: every pair of columns.

**6. Contrast.** axe-core (a new dependency, MPL-2.0, loaded only on this page) runs its colour
contrast rule on the samples and the page shows its answer on each cell: the ratio, the two colours
and the limit, or "needs review" where axe can't tell. axe measures text only: a cell it skips (no
text of its own, an `option`, anything disabled, and its contents and label) says "not checked".
One run at a time (`axe.run` throws if called mid-run), after animations finish, on the samples
only (not the answers shown), again when a picker, light or dark, the theme order or the stylesheet
changes.

**Accepted limits:** combinations of three states aren't shown; checks axe doesn't make are left to
the eye: contrast of inks, edges, lines and focus rings (axe has no rule for WCAG 1.4.11), turned-off
controls, and whether focus differs enough from rest.

**Checks.** End to end, acting as a person: the page opens for an admin, with a row for every
marker (the both-ways check of 1) and a column for every state; a forced hover matches a real one.

**Not in this ticket:** editing values (the theme editor proper), high contrast, a theme on
Somefreq before T-180 (until then, a trial on localhost). Later: the grid once per enabled theme,
side by side, once T-182 settles light and dark versions of a child theme.

**Order:** 1, 2 and 3; then 4 and 5; then 6.

**Gaps found in use (2026-12-23, building T-192).** axe blends quiet text (the text colour at an
alpha) over white rather than the surface behind it: on lilac it read 3.35:1 for text drawn at
4.69:1. It barely shows on a near-white page. A run is measured cell by cell after each picker
change; reading answers before it ends gives the last picker's.
