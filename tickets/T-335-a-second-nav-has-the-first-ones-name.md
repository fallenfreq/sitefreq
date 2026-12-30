---
id: T-335
name: "A second nav on a page has the first one's name"
epic: Editor
type: bug
state: done
priority:
created: 2026-12-30
completed: 2026-12-30
related: [T-003]
---

## Who it's for and the problem

People who use a screen reader. A page can have a second `site-nav` with a menu of its own (T-003), such as one in the
footer, and both are announced as "Main", so the list of a page's navs doesn't tell them apart.

## What it should do

- A page builder can name a nav, and one with no name of its own stays "Main".

## Agreed (owner, 2026-12-30)

- **`site-nav` has a `label` setting**, the name its `SiteNav` already gives the nav, and the usual one for an
  accessible name in component libraries; `aria-label` would read as the attribute of its outer `<header>`.
- **Unset, it's Main.** The default page frame sets none: its nav is the main one.
- **Two navs left as Main are axe-core's to report** ("landmark-unique"), not a check of our own.
- **Accepted limit:** `label=""` leaves the nav with no name, as the browser ignores an empty one; axe-core reports it
  as it does two navs both Main.

## Live

On Somefreq in Sitefreq 0.8.5 (2026-12-30, 23:34 UTC), released as 0.8.4 (48e15cb2).
