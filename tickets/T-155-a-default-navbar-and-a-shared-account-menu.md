---
id: T-155
name: 'A default navbar and a shared account menu'
epic: 'Split: site from platform'
type: feature
state: unstarted
priority:
created: 2026-12-12
completed:
related: [T-153, T-157]
---

## Who it's for and the problem

`App.vue` builds Somefreq's menu (Contact, Portfolio, Demo) and the account menu in one list, with
Somefreq's brand and dark mode switch in `SiteNav`'s slots. A new site needs a working navbar
without writing one, and a site that writes its own needs the account menu without copying it.

## What it should do

`SiteNav` stays a reusable Vue component with its items and slots. A navbar is ordinary code:
its menu stays `NavItem`s (which already take functions and components), never a JSON or
database setting, and the platform has no menu-specific hooks.

- The account items (Log in, or Account, Admin for admins, and Sign out) become one shared piece
  a custom navbar can reuse.
- The session helpers a navbar needs (`signedIn`, `hasRole`, `whenSignInKnown`, `signIn`,
  `signOut`) are reachable through the platform's public client exports, so no site imports
  platform internals.
- The default navbar, used when a site gives none (T-153), is `SiteNav` with the site's brand
  and the account menu.
- A custom navbar decides its own look and should keep an obvious sign-in or account entry; the
  platform adds no second menu to it.

This ticket adds the `navigation` setting with its default (T-153). The frame around every page
(navbar, page, footer) is expected to become a page container later, so the setting stays a plain
slot in the shell, with nothing built on it.

Somefreq's navbar (T-157) composes `SiteNav`, its brand, the Demo links shown when signed in,
the dark mode switch and the shared account menu.

Done when Somefreq's header looks and behaves as now (narrow screens too), the default navbar
signs in and out and shows Admin only to admins, and a protected address visited directly is
still refused without sign-in or the role.
