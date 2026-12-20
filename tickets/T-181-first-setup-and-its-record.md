---
id: T-181
name: 'First setup, and its record'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-15
completed:
related: [T-137, T-159, T-163, T-177, T-180, T-201, T-206]
---

## Who it's for and the problem

A new site gets its design from the reset seed, which wipes themes and vocabulary each time, and
the stylesheet warns "run the seed" when the seed's version changes. Nothing records that a site
was set up, so nothing stops a reset of a live site's design.

## What it should do

From T-206: the update step adds the release's names to the database's copy, and removes in one
guarded delete only those no installed theme uses; the app never deletes a theme to get one
through. It installs the platform's new theme releases too, and a site deployed from a push needs
it as well, before the first admin visit (a migration inserting the names is the usual way).

The plan's "Safe initialisation and database migration" (T-159):

- First setup: import the platform's themes (T-180), then in one transaction the starter list
  (Root on, Dark on for the dark switch, the rest off), the collapse widths, the stylesheet built
  from them (T-201: the server never builds it) and a record that setup is done. A plain insert of the record guards it. With the record there, setup never runs
  again; later runs only import new themes, off.
- An empty database is new. One with content and no record stops with a message: never a reset.
- The class vocabulary is the platform's data, kept apart from themes; settle how a release's
  vocabulary changes reach a site (it is the design system's, `@sitefreq/design-system`).
- The version warning goes. The reset stays as a tool for the platform's own development and
  checks, never a step of setup or updating.
- For now it runs by a command and in the test site; how a site owner starts it is T-163.
