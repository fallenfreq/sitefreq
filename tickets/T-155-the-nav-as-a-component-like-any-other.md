---
id: T-155
name: 'The nav as a component like any other, and a shared account menu'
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

The nav is a component like any other, usable anywhere; later, page frames place it, and there is
a default page frame (not part of this work). `SiteNav` is that component, with its
items and slots: no second, "default" navbar is made. Its menu stays `NavItem`s (which already
take functions and components), never a JSON or database setting, and the platform has no
menu-specific hooks.

- The account items (Log in, or Account, Admin for admins, and Sign out) become one shared piece
  any nav can include, so a site's own nav doesn't copy them. Its name goes to the owner first.
- The session helpers a nav needs (`signedIn`, `hasRole`, `whenSignInKnown`, `signIn`,
  `signOut`) are reachable through the platform's public client exports, so no site imports
  platform internals.
- Until page frames exist, the shell's header and footer stand in for the default page frame:
  for a site that gives nothing, the header shows `SiteNav` with the site's brand and the account
  items.
- A site's own nav decides its own look and should keep an obvious sign-in or account entry; the
  platform adds no second menu to it.

This ticket adds the `navigation` setting (T-153): a plain slot in the shell's header, only so a
site such as Somefreq keeps its own menu until page frames replace it, with nothing built on it.

Somefreq's nav (T-157) composes `SiteNav`, its brand, the Demo links shown when signed in, the
dark mode switch and the shared account items.

Done when Somefreq's header looks and behaves as now (narrow screens too), the stand-in header
signs in and out and shows Admin only to admins, and a protected address visited directly is
still refused without sign-in or the role.
