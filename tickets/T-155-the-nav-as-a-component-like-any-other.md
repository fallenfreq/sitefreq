---
id: T-155
name: 'The nav as a component like any other, and headless account links'
epic: 'Split: site from platform'
type: feature
state: done
priority:
created: 2026-12-12
completed: 2026-12-13
related: [T-153, T-156, T-157]
---

## Who it's for and the problem

`App.vue` builds Somefreq's menu (Contact, Portfolio, Demo) and the account menu in one list, with
Somefreq's brand and dark mode switch in `SiteNav`'s slots. A new site needs a working navbar
without writing one, and a site that writes its own needs the account menu without copying it.

## What it should do

The nav is a component like any other, usable anywhere; later, page frames place it, and there is
a default page frame (not part of this work). `SiteNav` is that component, with its
items and slots: no second, "default" navbar is made. Its menu stays `NavItem`s (which already
take functions and components), never a JSON or database setting, and the platform has no
menu-specific hooks.

- Which account links someone sees is headless, with no look: `accountLinks`, a list that follows
  sign-in (Log in; or Account, Admin for admins, and Sign out), each a title, an icon name and an
  address or a command. A site's own nav draws it its own way. It decides only what shows: the
  router and the server still refuse a protected address visited directly.
- `SiteNav` always draws the account button with those links inside, so a site using it adds no
  account items. It has no setting to hide the button: it is a site's main nav, where people look
  for sign-in. A setting can come if someone needs one (an accepted limit, not code).
- The session helpers a nav needs (`signedIn`, `hasRole`, `whenSignInKnown`, `signIn`,
  `signOut`), `accountLinks`, `SiteNav` with its item types, and the startup are reachable through
  the platform's first public client entry, so no site imports platform internals.
- Until page frames exist, today's one frame around every page (header, page and footer) stands
  in for the default one: for a site that gives nothing, its header shows `SiteNav` with the
  site's title as its brand (T-156 makes that the `brand` setting).
- A site's own nav decides its own look and should keep an obvious sign-in or account entry; the
  platform adds no second menu to it.

This ticket adds the `navigation` setting (T-153): a plain slot in that frame's header, only so a
site such as Somefreq keeps its own menu until page frames replace it, with nothing built on it.

Somefreq's nav, `SomefreqNav`, composes `SiteNav`, its brand, the Demo links shown when signed in
and the dark mode switch; T-157 moves it into Somefreq's package.

Done when Somefreq's header looks and behaves as now (narrow screens too), the stand-in header
signs in and out and shows Admin only to admins, and a protected address visited directly is
still refused without sign-in or the role.
