---
id: T-154
name: "The site's routes join the one router"
epic: 'Split: site from platform'
type: feature
state: done
priority:
created: 2026-12-12
completed: 2026-12-13
related: [T-153, T-159]
---

## Who it's for and the problem

`client/src/router/index.ts` holds the platform's routes and Somefreq's in one list. A site needs
to add its own pages and old addresses without editing the platform's router.

## What it should do

A site's `routes` setting (T-153) is a flat list of its routes and redirects, empty by default.
Before the single router is made, each name and path is checked against the platform's, and a
clash fails clearly. No configurable core paths, nested or dynamic route API, merging, hooks or
home page override. Menu entries don't make routes or grant access; the guards (`meta.signIn`,
`meta.role`) and server checks still decide, for direct visits too.

What counts as a clash (owner-approved): the platform owns the first part of its addresses (`/`
itself and everything under `account`, `admin`, `c`, `editor`, `preview`, `no-access`, `docs`,
`glossary`, read from its route list), so a site route must start with a fixed first part not on
it. Exact matching would miss `/c/news`, which Vue Router lets beat `/c/:collectionSlug`
silently; with first parts, platform pages added later under its own never break a site. A clash
is refused, not warned: a warning is easily missed, and the platform links to its own pages. A
site wanting a platform page replaced would get an explicit setting later. Names can't repeat;
two site routes Vue Router reads as the same pattern are refused. No `alias` (an old address is a
redirect) and no `//`. Accepted limits: no catch-all not-found page; the same site address in
other capitals isn't caught.

Today's split:

- Platform: home (`HomeView`, the `home` CMS page), account, admin and its pages and collections,
  collections (`/c/:collectionSlug`), the editor and a stored page's editor, page preview, No
  access, and the design system's docs and glossary (`/docs`, `/glossary`, which move on with the
  design system later).
- Somefreq's: Contact, the old portfolio redirects (`/portfolio/branding`,
  `/portfolio/web-design`), and the demos (`/demo/editor`, `/demo/map`; the map needs the Maps
  key, which stays required until stage 2 makes it optional, T-159).

Done when every existing address still works, and a site route reusing a platform name or path
fails with a message saying which.
