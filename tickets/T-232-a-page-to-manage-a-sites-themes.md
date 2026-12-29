---
id: T-232
name: "A page to manage a site's themes"
epic: 'Split: safe setup and themes'
type: feature
state: started
priority:
created: 2026-12-24
completed:
related:
    [
        T-159,
        T-162,
        T-163,
        T-177,
        T-180,
        T-181,
        T-182,
        T-201,
        T-204,
        T-206,
        T-224,
        T-226,
        T-227,
        T-238,
        T-307,
    ]
---

## Who it's for and the problem

A site's admin. Part of the MVP (owner, 2026-12-24). Nothing in the app shows a site's themes or changes
which are on: `setEnabledThemes`, which writes that list, is called by the reset seed alone, which
deletes every theme first. So a site can't turn Dark off, or move to the newer Root an update brings.
Somefreq uses `pnpm seed:live` after each release that changes Root or Dark, which a site with themes of
its own can't do.

## What it should do

One admin page listing the site's themes, each with its version and whether it's on. From what's agreed
for the MVP (T-159's "Complete-theme import: one transaction" and its table of actions; T-177):

- **Turn a theme on or off**, and choose their order: the first is the main theme. The last one that's
  on can't be turned off.
- **Switch to a newer version** when an update brings one. Never by itself (T-204, owner).
- **Go back** to the version before, while it's installed.
- **See a change before visitors do**, then publish it (T-201).
- **Delete** a theme, or an old version, that's off.
- **The warnings** each theme's build gives, in full (T-162): today a notice shows the first alone.

Each change is one design save: the list and the stylesheet built from it. The list is held to every
check `setEnabledThemes` makes today.

Not here: editing a theme (the theme editor), and a store of themes.

## To settle

- **Installing a theme from a file** on this page: in the MVP (owner, 2026-12-24).
- **Where the page sits** among the admin pages, which are to be redesigned (a ticket of its own).

On switching, from the review of T-181's first plan (2026-12-24), which held it:

- **When a shipped release is installed.** Agreed in T-206 and T-181: on the first admin visit after a
  deploy, off; left out until this page is built (owner, 2026-12-24). Installing it when it's switched to instead saves about 16,500 of the free plan's
  100,000 daily rows a Root, and a copy of each release nobody used. Root's and Dark's files come
  with the app's code, so it can be offered with nothing stored. Lost: a child theme that needs the
  new Root is refused until the admin switches. T-162, T-163, T-204, T-206 and T-224 say the first
  way too.
- **Root and Dark go together** when both are on, as Dark's range may need the new Root (Dark 1.0.1
  works with Root ^2.131.1). Each is replaced in its place, and only where it's on: a site that
  took Dark off doesn't get it back.
- **A site's own theme built on Root, whose range leaves the new Root out** (its next major): turned
  off with a warning, or the switch refused naming it? T-204 lets a publish do the first for a fork's
  children.
- **A new Root whose class another theme that's on has.**
- **After a rollback of Sitefreq**, T-206 promises advice to switch to the theme's older release: the
  same way back.
- **Whether a notice says a newer version is there**, or only this page does.

As Shopify does it: an update that removes or narrows nothing replaces the theme in place, if the
merchant hasn't changed its files; any other is added as an unpublished copy to review and publish.

## Plan (draft 4, 2026-12-24)

The owner tried a clickable example the same day and took it as the starting point: the behaviour below
is its, but that the bar runs along the screen's edge and reasons are text, not tooltips. The example's code is thrown away. The owner's
conditions for the real page: nothing written twice (new components and composables, and existing code
moved out, where that's what it takes), each concern in one place, Vue's own patterns, and the design
system's spec followed.

### How others do it

WordPress, Shopify, Ghost and Drupal have one theme in use; the rest are in a list, each previewed, then
made live. WordPress and Drupal don't let the one in use be removed. Ghost and Shopify go back by picking
the old one again. Ours differs in that several are on at once, in an order, so each has a switch.

### What an admin sees

- **One page, `/admin/themes`**: the themes that are on, in order, then those that are off. Each says its
  name, version, who made it, where it shows, and whether it's the main theme. A site still being set up
  says so instead.
- **A change shows at once, to them alone.** Every page but the editor is drawn with it, and a bar on each
  of those says what isn't published, with Publish and Discard. There's no preview to open. The editor is
  drawn as visitors have the site, since what it offers an author comes from the published design.
- **Publish** changes it for visitors. **Discard** puts back what they have.
- **A change that can't be made can't be pressed**, and says why beside it: the last theme can't go off,
  and a theme built on another can't go on while that one is off.
- **Turning a theme off takes those built on it off too**, and the bar names them.
- **An update** is offered on the theme's card, naming the themes that go with it. One built on it with no
  release that works with the new one goes off: said before it's pressed, and in the bar.
- **Versions**: those there to go back to, and to delete when nothing uses them. Going back leaves the themes
  built on it as they are where they still work, so it never brings a newer version on.
- **Warnings**: every one stored, on the theme it's about, and how many more there were. The notice on other
  admin pages says only that there are some, with a button to this page.
- **Add theme**: they choose a theme file. It's added, off, with any warnings, or refused with every reason
  (T-180's check, `checkThemeInstall`). It's saved at once, as it changes nothing visitors see.
  One built on a release of Root that isn't on yet says to update Root first.
- **If the themes were changed somewhere else meanwhile**, the bar says so and offers Discard alone. A
  change is a few presses to make again; merging two is a mechanism nobody needs yet.
- **If the changes can't be built** (the stylesheet too large), the bar says why, Publish is off, and the
  page stays as it was last drawn.
- **With Dark off, the site is light**, whatever the device asks for. Visitors see no dark mode switch. An
  admin sees it greyed out, saying Dark is off so visitors don't see it: at once, before publishing.

### Where each thing lives

On the server and shared with the browser (`api/src/domain/`):

| Concern                                                                                                                  | Where                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Which lists of themes are allowed, what each edit makes of a list, and why a release can't be deleted                    | `enabledList.ts`, new: plain functions on theme IDs and versions, which return a reason and never throw. Its own package export |
| Reading the page's themes, in one batch: the design's version, the list, the releases, the collapse widths, the warnings | `siteDesign.ts`                                                                                                                 |
| Deleting a release                                                                                                       | `themeStore.ts`                                                                                                                 |
| Publishing: the list and the stylesheet in one design save                                                               | `siteDesign.ts`. The writes it shares with `storeStylesheet` and `setEnabledThemes` become functions all three call             |
| Building from a release Sitefreq brings that isn't installed: its rows from its file                                     | `platformInstall.ts`                                                                                                            |

In the browser (`client/src/`):

| Concern                                                                                     | Where                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Server data                                                                                 | `services/siteThemes.ts` on TanStack Query, as `services/pages.ts`                                                                                                                         |
| Which stylesheet the page is drawn with: the stored one, or one built here                  | `services/pageStylesheet.ts`, new, alone                                                                                                                                                   |
| Which themes are on in the page as it's drawn                                               | `stores/pageThemesStore.ts`, Pinia (`isThemeOn('theme-dark')`), filled by `pageStylesheet.ts`                                                                                              |
| Building one, or saying why it stopped                                                      | `services/stylesheetBuild.ts`, out of `stylesheetRebuild.ts`                                                                                                                               |
| What every design save from a page sends, and an install's calls                            | `services/designSaves.ts`, out of `stylesheetRebuild.ts` and `designSetup.ts`                                                                                                              |
| A write that then reads its list again, unless there was no answer                          | `composables/useReloadingMutation.ts`, out of `useListItemActions.ts`                                                                                                                      |
| An element's height as a CSS variable, for what sits beside it                              | `composables/useHeightVariable.ts`, out of `EditorTopBar.vue`                                                                                                                              |
| The unpublished changes: the list they were made from and the list wanted, kept for the tab | `stores/themeDraftStore.ts`, Pinia: state alone                                                                                                                                            |
| The edits, whether each is allowed, and what's changed in words (the page and the bar)      | `composables/useThemeDraft.ts`                                                                                                                                                             |
| Building the draft, showing it, publishing, discarding (the bar alone)                      | `composables/useDraftPublish.ts`                                                                                                                                                           |
| The page and its parts                                                                      | `views/admin/themes/ThemesView.vue`; `components/admin/themes/`: `ThemeCard`, `ThemeVersions`, `ThemeDraftBar`                                                                             |
| Adding a theme: choosing the file, checking it, what it says                                | `components/admin/themes/AddTheme.vue`. The browser's own file picker, opened by an `SfButton`; the reasons, or the warnings, stay on the page until closed, as an install's aren't stored |

- **The rules are written once.** Whether an edit is allowed is the server's own check of the list it
  makes, so what's disabled, and why, never differs from what's refused.
- **Why a store.** The page, the bar and the app's frame share the draft. It holds the two lists and
  nothing worked out from them. The bar, the builder and the install are loaded only for an admin with a
  draft, so visitors get the small store alone.
- **One build, one owner of what's shown.** The build is a query keyed by the wanted list and the design's
  version, so the newest change wins. The bar gives its result to `pageStylesheet.ts` and takes it back when
  it goes (the editor, signing out). The rebuild after an update refreshes the stored stylesheet through
  the same file, so it never replaces what an admin is looking at. The theme states page (on another
  branch) finds the stylesheet itself today: it reads this file instead once both are in main.
- **Not made shared, as there's one use or a few lines:** a card with a header, a bar with buttons,
  unsaved-change state, confirm then delete, loading and failed states (`SfStatusDisplay` does those).
- `buildWarningMessage`, `useIsAdmin`, `showConfirm` and the `Sf` controls are used as they are.

### Publishing

- **Publish makes one chain of saves from one version of the design**: each install Root and Dark need,
  parent first, then the list with its stylesheet. Each is sent with the version the one before it made,
  never one read again, so a save by anyone else in between refuses the rest. (The install's check gives
  the version it read; a new site's setup relies on that, and this doesn't.)
- It's offered only while the published list is the one the changes were made from. The list is compared, not
  the version, which a rebuild raises too.
- **It sends the build made for the list it sends.** A build carries its list and version; until the one for
  the wanted list is done, Publish is busy. The server can't check that they match.
- **Once the published list is the wanted one, there's nothing unpublished**, asked before anything else, so
  an admin's own publish never reads as somebody else's, one whose answer was lost included. After a publish
  the stored stylesheet and the themes are read first, and the changes cleared after. With no answer, the
  themes are read again before the next try.
- An install that went through before a refusal stays, off, and the next Publish finds it.
- After it: the stored stylesheet is shown, and the editor's token list and the themes are read again. The
  rebuild after an update, and a new site's setup, read the themes again too, or an admin's own tab
  would make their first Publish refused.
- **Newer releases of Root and Dark are installed when published**, not on the first visit after a deploy,
  as T-206 and T-181 say: a site that never switches writes nothing.
- **Rows are taken from Sitefreq's own files** where the release is the one it brings, so the usual change
  asks the server for none: sending the design takes 83 ms of its CPU, accepted once a deploy (T-201).

### Deleting

- A release that's on can't be, nor one the changes use, nor the last of a theme while a theme built on it
  is installed. What comes with this Sitefreq can only be turned off.
- The last release of a theme takes the theme with it. It's a design save. Deleting a Root counts
  2,653 rows towards the day's 100,000 (local D1, 2026-12-24, which counted 16,505 for its install, as live's
  16,504 did).

### Whether a theme is on, and the dark mode switch

With Dark off, the page's first script still adds `theme-dark` when the device asks for dark, so code blocks
and Somefreq's map would go dark on a light page. The owner's split (2026-12-24): the system answers one
general question, whether a theme is on, and what relies on a theme asks it and deals with the answer.
Nothing in the system is about Dark alone.

- **It's done in the stores and the switch alone** (owner, 2026-12-25), which everything else reads. The page's
  first script stays as it is: it still adds `theme-dark` where the device asks, which draws nothing with Dark
  off, and the store takes it away as the app starts.
- **The build says which themes it wrote** (owner, 2026-12-25), in the stylesheet, as a property of the root,
  `--sitefreq-themes-on`. It knows; working it out from the stylesheet's rules, as step 6 first did, would break when
  how they're written changes, and left the page blank when the stylesheet didn't load.
- **A Pinia store holds it** (`pageThemesStore`, owner, 2026-12-24): which themes are on in the page as it's drawn.
  `pageStylesheet.ts` fills it as the app starts and each time it changes what's shown, unpublished changes
  included. Where the stylesheet doesn't say (one an older release built, or none), a theme is taken to be on, as
  before. It holds nothing else about themes. Sites can use it too, from the platform's entry.
- **The dark mode store asks it.** It keeps what the device or the person asked for, and shows dark only while
  Dark is on, so code blocks, the map and the editor are right with no check of their own, and turning Dark back
  on shows at once. It also says whether there's a dark mode (`isAvailable`) and whether its switch shows
  (`isSwitchShown`), which the switch and the editor's menu row read.
- **The greyed switch says why** in its tooltip.
- **Which two themes the switch changes between** was T-182's, and is picked on this page since T-238: a site's
  setting, not the switch's own, as the first script needs it before there's a switch.

### The design system

- "Main theme" is a state: `sf-status sf-single-line`, not a tag.
- The bar runs along the screen's bottom edge, above the cards: `sl-pin-bottom sl-inset-line sf-depth-2
sf-is-overlay` and the three `sf-is-edge-*` it touches. As the frame's last child it follows the footer at a page's end,
  covering nothing (run in Chrome and WebKit). Toasts and the stored page's Edit button sit above it, by its
  height.
- A card is `sf-depth-1` on an `<article>`, a version row `sl-split` with `--sl-template`, headings
  `sf-heading-*`. A theme's warnings are a box of messages, `sf-depth-1 sf-loudness-2 sf-variant-warning`
  (T-307). Component CSS only where no class says it, in `@layer ui`. No new class or token.
- Why a switch can't be moved is text beside it, tied to it with `aria-describedby`.

### Not here

The admin pages' nav (its own ticket, on another branch): the Admin page gets one more button till then. A
notice that an update has a newer Root: this page alone says so. Advice after a rollback is a build
warning already, and going back is "Versions".

### Accepted limits

- **An edited Root or Dark added under its own ID isn't refused** (owner, 2026-12-24): it's an admin's own
  doing. It counts as that release, so Sitefreq's real one of that version isn't offered, and a publish may
  draw from Sitefreq's file instead of theirs. The docs say how to make a fork, with an ID of its own; the theme
  editor will make them, and the theme store will let only a theme's owner publish it.
- Changes naming a release that's gone (deleted, or one a later Sitefreq no longer brings) can't be
  published: the bar says which, by the list's own rules, and offers Discard.
- With nothing unpublished, a page open while somebody else publishes keeps its look until it's reloaded, as a
  visitor's does; the list of themes is up to date.
- **An author a theme's file names isn't checked** (as the owner's answer on an edited Root, 2026-12-24: whose a
  theme is, is the store's to hold), so the page doesn't show it: it says only which themes come with Sitefreq.
- A warning names at most three of its pieces, as stored (T-206).

### Checks

- **API tests:** each rule and each edit, by the list it makes; publishing stores the list and the
  stylesheet, or neither; a save landing at each point of a publish, by another admin, refuses the rest and
  loses nothing; refused from an older release's page and for a non-admin; each delete and each refusal.
- **Browser checks**, with the calls stood in for: a change shows and what visitors get doesn't; quick
  changes end on the last; Publish sends what the bar said; Discard; the themes changed elsewhere; a
  build that stops; a reload with changes, and with a rebuild due too; the editor drawn as published; Dark
  off on a device asking for dark, as a visitor and as an admin; the bar, a toast and the Edit button on a phone; a visitor's page downloads
  none of it. By roles and words, under both themes.
- Adding a theme: added, off; refused, with its reasons; already installed; a file that isn't a theme.
- By hand, signed in: update (from a copy of today's Root with a lower version, on a throwaway database: older files are
  refused), publish, go back,
  delete.

The new names were approved by the owner on 2026-12-24.

### Steps

1. The rules out of `enabledListOf`, and the edits. Only its messages change.
2. The server's read, publish and delete.
3. The browser's shared pieces moved out: the stylesheet, the build, design saves, the reloading write, the
   height. Nothing changes for anyone.
4. The draft and the page: turning on and off, order, the main theme, publish.
5. Updates, versions, deleting.
6. Dark off; warnings and the notice.
7. Add theme.
8. The docs: `docs/themes.md` (making a fork from a theme file among it), `docs/sites.md`, `docs/errors.md`, and T-162, T-163, T-181, T-182, T-204, T-206
   where they say it otherwise. Somefreq then stops needing `pnpm seed:live`.

### How the notice reaches this page

`rebuildStylesheetIfDue` returns what it found, and `createSiteApp`, which has the router, shows the notice, but
not on this page.

### Changed after the review of draft 1

A separate agent (2026-12-24), its main claims checked: the install check run on Dark with a Root only in
the draft, and the build run twice from the files (the same stylesheet, 55 ms), the rest read in the code.
Taken:

- A publish could undo another admin's change, through the install or when the tab was returned to: one
  chain of saves, and the list the changes were made from.
- Dark couldn't be previewed on a Root not installed: its rows come from the file.
- Nothing owned the stylesheet shown, so two builds, or a rebuild, could replace it.
- Hiding the dark switch left half the page dark.
- Toasts covered Publish; the widths' source; a build that stops; an admin's own rebuild refusing their
  Publish; the server sending the design for every change.
- `ThemeWarnings` was too small a part, and one composable did two jobs.

### Changed after the check of draft 3

The same agent (2026-12-24): ready to build once these were written in, and none of the pieces to join. The
first was run again here; the rest read. Declined by the owner: refusing an edited Root
under Sitefreq's name. Taken: an admin's own publish
reading as someone else's; Publish before its build is done; the store empty until the first change; Dark
turned back on not showing on a dark device; where the greyed switch says why; Add theme's place; the check
by hand; the notice's router.

## Progress

- **Step 1, done 2026-12-24.** The rules are in `api/src/domain/enabledList.ts`, with the page's edits. The
  refusals' words are now an admin's. Two themes with one class is now a bad request, not a conflict, which is
  left to mean the design changed since. Reviewed: 300,000 made-up lists judged the same by the old rules and the
  new; taken, going back moved a theme built on it forward, and no test caught versions sorted as text.
- **Step 2, built 2026-12-24.** `readSiteThemes`, `publishThemes` and `deleteThemeRelease`, and their calls (`themes`,
  `publishThemes`, `deleteRelease`). A publish shares its writes with `storeStylesheet` and `setEnabledThemes`. What
  comes with this Sitefreq isn't refused by the server: the page doesn't offer it, as there'd be nothing gone.
  Reviewed: old and new side by side gave the same results, and failing each statement in turn left nothing
  half done. Taken: a message naming a raw ID, two rules no test held, three untrue comments.
- **Step 3, built 2026-12-24.** Out of the code that had them: `pageStylesheet.ts`, `stylesheetBuild.ts`,
  `designSaves.ts`, `useReloadingMutation.ts`, `useHeightVariable.ts`. An install's calls stay in `designSetup.ts`
  until step 5 needs them too. The browser checks of what they came from pass in all four settings.
  Reviewed: a move, with one untrue comment and one needless part, both fixed.
- **Step 4, built 2026-12-24.** The page, its card, the bar, the draft's store and the two composables. Where it
  differs from the plan: Publish first reads the themes again, which settles a lost answer, a rebuild since and
  somebody else's change in one step, and then waits for the build of its own list, so nothing tracks whether a
  build is the right one. The bar's box spans the screen in an `sl-inset`, as the spec's table has it for a bar
  lined up with the page. What a change does in words is `listChanges`, beside the rules. Rows of releases are
  joined by `joinedRows`, out of the install's check.
  Reviewed in the running page, then partly redesigned: the changes ended in four places, of which one read the
  new stylesheet, so an admin could be left looking at the old one. Publishing and discarding are now one
  write each, from the press until the changes are over: they finish whatever page the admin goes to, and nothing
  is edited meanwhile. Also taken: a page left blank where storage is blocked; Safari downloading a
  stylesheet again when its link's `media` changes, leaving the page unstyled, so it's switched through its loaded
  sheet; focus lost as a card moves; what changed not read out. Found on the way: the reload never read the
  stylesheet to its end, so Chrome could keep the request open. The checks were seen to catch four of these put
  back. A draft stays in the tab after signing out: accepted, as only an admin sees it.
- **Step 5, built 2026-12-25.** First two things step 4 left patched (owner, 2026-12-24: at the foundation, not
  patched): drawing the changes (`useDraftPreview`) is apart from publishing them (`useDraftPublish`), and a publish
  makes calls of its own rather than using the page's reads, so offline it fails at once with no special case.
  Then updates, going back and deleting. What Sitefreq brings is listed from its files (`platformReleases.ts`,
  `knownReleases.ts`), built from them (`themesBuild.ts`) and installed by the publish (`themesSaves.ts`), each save
  made from the version the one before it made. On a card, "Versions" is a disclosure rather than a menu's
  item, and lists what can be deleted.
  Reviewed: publishing, going back and two tabs at once were sound. Taken, at their causes: deleting had no lock,
  so a publish pressed meanwhile made it fail (publishing, discarding and deleting now share one,
  `themesSaves.ts`); going back didn't say beforehand what else it changed (one function says it, for updates too);
  what's known after a publish left out what it had installed. The cards' logic is apart from the draft
  (`useThemeCards`).
- **Step 6, built 2026-12-25.** Dark off, in the stores and the switch ("Whether a theme is on", above).
  Warnings: each theme's on its card, and the notice on other pages leads there. Reviewed. The owner asked
  whether any fix was a patch, and three were, redone at their roots: the build says which themes are on (above);
  `SiteNav` counted a column for whatever a site gives its end, and now makes room only for what shows; and a
  tooltip's words went on the box round its control, where a screen reader misses them, and now go on the control,
  for every one that adds to its control's name.
- **Step 7, built 2026-12-25.** `AddTheme`, below the lists: a file is checked as any install is, then added,
  off, with what was untidy, or refused with every reason. One built on a Root the site hasn't is told to update
  Root first. A file made before Sitefreq 4.0 is refused (T-227), Lilac's as it stands on its branch among them.
- **Step 8, written 2026-12-25.** `docs/themes.md` ("Managing a site's themes", with making a fork from a file, and
  "What relies on a theme"), `docs/sites.md`, `docs/errors.md`, and what T-162, T-163, T-204 and T-206 said
  otherwise. Somefreq no longer needs `pnpm seed:live` after a release that changes Root or Dark.
  The whole was then reviewed by an agent new to it: sound, with no patch in step 6's last fixes. Taken: the size
  limit is one rule the install's check and the server share, so a theme too large says so with the other reasons;
  "update Root" says to publish it too; "the same release" is written once (`isSameRelease`); a long name or a
  file with thousands of faults no longer breaks the page; closing what was said keeps focus.
- **Names, 2026-12-25** (owner: a name's length and characters are the boundary's to hold). A theme's name was
  any text up to its column's 256 characters. It's now at most 64, as its class is, and one line with no space at
  either end; a part's label, the other name people read, takes the same rule at its 128 (`shownName.ts`, in
  the file's schema and again on the server). One that breaks it is refused, not trimmed.
- **Brought up to date with main, 2026-12-25** (the accent, Lilac, the theme states page). The states page
  rewrote only the stored stylesheet, so its hovered and focused columns were wrong while an admin looked at
  unpublished changes; `pageStylesheet.ts`, which makes every change to the page's stylesheet, now tells it of each.
  Somefreq's check of its own themes goes through the install's check, and Lilac passes it with no warnings.
  Reviewed after the move by a separate agent: ready to go live. Taken: the "Main theme" label is plain, as main's
  labels are since T-226. Accepted: a name of only invisible characters passes, as Persian and joined emoji need
  some of them, and only an admin adding such a file could cause it.
- **Wording, 2026-12-25** (owner). In the docs an author releases a theme; a site's changes are published. The
  bar's button stays "Publish": the bar around it says what's published, and that only the admin sees it until then.
- **Next:** by hand, signed in, once it runs on the main checkout.
