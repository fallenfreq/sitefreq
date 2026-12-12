---
id: T-154
name: "The site's routes join the one router"
epic: 'Split: site from platform'
type: feature
state: unstarted
priority:
created: 2026-12-12
completed:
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
