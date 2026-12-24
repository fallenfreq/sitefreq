---
id: T-227
name: 'Install a theme made before the last change'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-23
completed:
related: [T-160, T-163, T-180, T-204, T-206]
---

## Who it's for and the problem

A site owner installing a theme someone else published, from the store (T-160) or an upload
(T-163). A theme made before the last change to what themes can use (a format change, or a name
taken away) should install with warnings, not be refused (T-206's "What it should do", owner,
2026-12-20). Nothing brings such a file yet: the platform's own themes are always made on the
running release. So T-180's install refuses one, saying installing it comes later (owner,
2026-12-23).

## What it should do

As T-206 and T-180 agree: show the warnings a build would give, install once the admin confirms,
keeping and leaving out as for themes already installed. Reading such a file needs its own format
and the names of its time.

## Shape (owner, 2026-12-24)

T-180's install is built for this now, so this ticket only adds to it: no version checks spread
through the code. Its first step brings a file to today's form, through a list with one entry per
format, each its schema and a typed step to the next, as event sourcing's upcasters do (Axon,
Protean) and verzod offers for zod 3 (this repo is on zod 4; no package named json-up is on npm,
checked 2026-12-24). The rest of the install sees today's form only. A
file's old names are checked against the database's copy of every name a release has had (T-206).
Today the list holds one entry; this ticket adds the older ones and the admin's confirming.

## Notes

Before other people publish themes. If the theme file's format is kept stable, an older file
differs only in names (owner, 2026-12-23: look again if the format changes once others use it).
