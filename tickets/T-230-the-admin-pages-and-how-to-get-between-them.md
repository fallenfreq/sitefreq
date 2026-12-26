---
id: T-230
name: 'The admin pages and how to get between them'
epic: Bigger work
type: feature
state: done
priority:
created: 2026-12-24
completed: 2026-12-26
related: [T-010, T-180, T-223, T-226, T-232, T-235, T-236]
---

**Who it's for and the problem.** A site's admin, looking after its pages and tags. The Admin page
is a line of text and three buttons (Manage pages, Manage tags, Theme states), and the Pages and
Tags pages don't link to each other: getting from pages to tags means going back through Admin or
the account menu. The owner finds it annoying (2026-12-24). The theme states page (T-223) will be
part of the theme editor one day, so the set of admin pages will grow.

**What it should do.** Redesign the Admin page and how it connects to Pages, Tags and the theme
pages, so moving between them is one step from any of them. How other sites' admin areas do it
first (most keep their sections in a nav that stays on every admin page), and what the Admin page
itself is for once that nav exists: a landing page worth having, or none.

**Not here.** What the Pages and Tags lists hold.

## Agreed (owner, 2026-12-25)

From a clickable trial, after looking at WordPress, Shopify, Ghost, Squarespace, Payload and Strapi
(all keep one list of sections down the side of every admin page; those with nothing to report open
straight on the first section):

- A nav down the side of every admin page, the page they're on marked. On a narrow screen the same
  links are a row above the page (a second menu button beside the site's own would confuse).
- The site's header and footer stay round the admin pages: the themes page (T-232) draws admin pages
  with unpublished theme changes, and the site's nav is the way back to the site.
- No Admin page of its own: Admin, in the account menu, opens Pages.

## Plan (draft 3, 2026-12-25)

Draft 1 was reviewed by an agent; draft 2 folded in its findings. Its one finding for the owner: to
keep each admin page's own margins, the frame borrowed `sl-center` (a reading column) and
`sl-inset-line` for jobs they don't mean. The owner chose (2026-12-25) the honest structure below,
which looks the same on a wide screen; the one thing it can't do, a list reaching a phone's edges from
inside the side nav, is a gap in the system (T-235), and until then an accepted limit.

### What an admin sees

- Every admin page has the nav: Pages, Tags, Themes, and Theme states under Themes, the first three
  with an icon. The page they're on is marked, and on Theme states, Themes as the group it's in.
- Where the site's `sm` breakpoint stacks the page, the links are a row above the page's title.
- `/admin` opens Pages. Every admin page keeps its address.
- The account button is marked as the group they're in on every admin page (today only on `/admin`).
- Each page's title, buttons and list are as now, but:
    - **On a phone the Pages and Tags lists stay inside the page's margins**, scrolling sideways in
      their card as on a wider screen; today they reach the screen's edges. Accepted until T-235.
    - Just above `sm` the page is narrower by the nav, so its list scrolls sideways at more widths
      than now, and the theme states grid sooner (looked at in Chrome while building).

### How

- **One route for the admin pages.** `/admin` is one route record with `AdminFrame` as its component,
  `signIn` and `role: 'admin'` on it (Vue Router merges a parent's `meta` into each child's, which the
  guard reads), named `admin`, a redirect to Pages, and the pages as its children. A new admin page
  then can't miss the frame or the guard. `AdminView.vue` goes.
- **The platform's names include children.** `joinRoutes` reads only top-level route names, so with
  children a site could take `admin-pages`. It asks Vue Router instead: `createRouterMatcher(platformRoutes,
{}).getRoutes()` gives every record, nested ones included, with its full address, for the names and
  the first parts both (so a child written with an absolute address is covered too). The refusal names
  the full address (`as the platform's /admin/pages is`). `getRoutes()` comes back ranked, not in the
  order written, so for a first part the refusal names its top-level record (one with no parent), else
  any: a site's `/admin/x` still names `/admin`, and `/editor/x` still `/editor`.
- **"The group they're in" by Vue Router's match.** `isAncestor` compares a child's address with the
  page's, so the account button, marked today on `/admin`, would be marked on no admin page. It asks
  what Vue Router's own active link asks (`useLink`'s `isActive`): the child's address, resolved, has its
  last matched record among the page's matched records, and each of its params equal to the page's
  (array params element by element). The params matter: every `/c/…` is one record, so without them
  Somefreq's Portfolio group (`/c/branding`, `/c/software-development`) would be marked on every tag
  page. True on every admin page for Admin (`/admin`), and for Themes on Theme states; an address that
  matches no route is never one (no record to match).
- **A side nav of its own, `SideNav`**, beside `SiteNav`: the platform has no side nav yet, and the
  admin pages are its first use (the docs could be another). It takes the links (`NavLink`s: title,
  icon, address), the nav's name for screen readers, and the page in its slot. It owns where the nav
  sits at each width, as those are one concern. Groups one level deep, as `SiteNav`'s (below, "With
  T-232").
- **`SideNav`'s layout**, every class as it's meant: an `sl-inset` (the page's side margins, "e.g. a
  page"), holding an `sl-stack`, holding an `sl-split sl-collapse-sm` ("e.g. a menu beside content")
  whose sides are the nav and the page.
    - The split writes its widths, `--sl-template: auto minmax(0, 1fr)`, so the page's side can get
      narrower than what's in it and a wide table scrolls in its scroll area instead of widening
      the page (layout.md, "A column narrower than what's in it"; stacked, T-236 does it).
    - The stack is there as responsive.md, "Which box is the container", advises: the split then
      stacks by the width between the margins, the same width the nav's wide and narrow lists
      (`sl-hide-below-sm`, `sl-show-below-sm`) ask, as the split is their container. Straight in the
      inset, the split would stack by the inset's whole width and the lists would disagree with it
      over a band two margins wide (T-010).
    - The nav's links wear no hide or show classes of their own: on the app's screens those would
      make the menu a container, and a container sized by its column is 0 wide (responsive.md, "The
      app's own screens"). The comment says so.
    - The nav starts on the inset line and the page ends on it, so both line up with the header. The
      room between them is the split's gap, the same when stacked; chosen by looking at both.
      Proven in Chrome on the trial (2026-12-25): at 1728px the nav's first link and the site's nav bar
      both start at 224px, and the Tags list's card ends at the bar's end (1504px); at 390px the row, the
      title and the bar start at 24px.
- **The page doesn't bring margins of its own inside it.** `SfPageShell` is the page's inset because
  it's the whole page; in a `SideNav` it's one side of it, and a second inset would move its content in
  by another margin. `SideNav` provides an injection key that `SfPageShell` defines and reads
  (`sideMarginsGiven`, an `InjectionKey<boolean>`), and `SfPageShell` is then a plain `sl-stack`. Vue's
  own way for an ancestor to tell what's inside it; the pages don't know where they sit. A provide
  reaches every descendant, so each `SfPageShell` provides `false` to its own content: the signal stops
  at the nearest shell, and a stored page shown inside an admin page (by a shell, which must be the
  inset its document mounts in) keeps its margins. `SfPageShell` is a site export, so its comment says
  that inside a side nav it's one side, not the page. A side nav inside a side nav's page would add
  margins twice: no case exists, so `SideNav`'s comment says it as a limit.
- **The lists lose their phone-only code.** `AdminList`'s phone bleed (`sl-bleed`, `sf-flush`, the
  edge classes, `sl-inset-line` below `sm`) assumes it sits straight in the page's inset, which in the
  frame it never does, and every list using it is an admin page's. Without it a list is the same card at
  every width. T-235 brings the behaviour back. `useCollapseBreakpoint` stays (`StackableSheet` uses it).
- **`AdminFrame`** is the route's component: the list of admin pages (`NavLink`s), and the page
  (`RouterView`) in a `SideNav`. Nothing else: no store or composable, as the nav holds no state (Vue
  Router knows the page they're on and marks it).
- **The nav's two lists reuse the site nav's pieces**, so no classes are copied: wide, an `SfMenu` of
  `SiteNavMenuLink`s (a menu row with its icon); narrow, a row of `SiteNavItem`s (the site nav's bar
  link, `sf-on-current` on the page they're on). Their comments say they're shared, and `SfMenu`'s that
  a menu can sit on the page as well as in a popover. Vue Router marks the page they're on with
  `aria-current="page"` in both.

### Names (approved by the owner, 2026-12-25)

- `SideNav` (`client/src/components/SideNav.vue`): a section's nav down the side of its pages.
- `AdminFrame` (`client/src/components/admin/AdminFrame.vue`): the admin pages' frame. The nav's name
  for screen readers: "Admin".
- Route names stay: `admin` (the parent, which redirects), `admin-pages`, `admin-collections`,
  `admin-theme-states`. Icons: `description` (Pages), `sell` (Tags), `palette` (Themes).
- `sideMarginsGiven`, the injection key (approved, 2026-12-26).

### Checks

- Unit (`client/test/routes.test.mjs`): a site route named as a platform child route is refused, its
  message naming the full address; `admin`'s refusal is unchanged; a site's `/admin/x` names `/admin`.
- E2E (`client/e2e/app.spec.ts`), as an admin with faked replies: `/admin` opens Pages; the nav goes to
  Tags and Theme states and back, the page they're on marked (`aria-current`); on a wide screen the
  nav's first link starts where the site's nav bar does and the page ends where the bar ends; at 390px
  the links are above the page's title and the Pages list's card sits inside the page's margins; the
  account button is marked on an admin page; a site nav group of tag pages isn't marked on another tag
  page.
- Changed (`client/e2e/siteSettings.spec.ts`, signed out at `/admin?settings=own-nav`): Vue Router
  applies `/admin`'s redirect before the guard, so sign-in's `returnTo` is now
  `/admin/pages?settings=own-nav`.
- `pnpm typecheck --all`, `pnpm test`, `pnpm test:ui` (a layout change).

### Docs

None describe the Admin page; `docs/sites.md` names `/admin` as a platform first part, which stays
true. `SideNav`'s and `SfPageShell`'s comments say why their layout is as it is.

### With T-232 (landing first, 2026-12-25)

T-180 Part 3 with T-232 lands before T-230 (the owner, 2026-12-25): it adds `/admin/themes` and a
"Manage themes" button in `AdminView.vue`. So T-230 rebases on it, and:

- `/admin/themes` becomes a child route; Themes joins the nav after Tags, and Theme states moves under
  it, indented. Each opens its own page; Themes is marked as the group they're in on Theme states
  (`isAncestor`, above).
- So `SideNav` has groups from the start, one level deep as `SiteNav`'s (`NavItem` with `children`):
  wide, the group's links in a nested `SfMenu` under its own link; narrow, the row lists them after
  their group's link. Their first case is Theme states.
- Checked in Chrome (2026-12-26): on Theme states, Root draws Themes in the accent's colour as the
  group they're in.
- Accepted limit: on a phone the row marks only the page they're on, Theme states, not Themes as its
  group. The row is the site nav's bar links, which mark a group only when it opens a dropdown;
  marking a link as a group would be a new prop for little gain.
