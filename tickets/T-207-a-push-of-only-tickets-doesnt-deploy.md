---
id: T-207
name: A push that changes only tickets doesn't deploy
epic: 'Split: safe setup and themes'
type: feature
state: started
priority:
created: 2026-12-20
completed:
related: [T-201, T-203, T-206, T-212]
---

## Who it's for and the problem

Site owners and admins. The stored stylesheet carries the stamp of the deploy that built it, and
an admin's page rebuilds it when the stamps differ (T-201). So every deploy rebuilds it, even one
that changed nothing the stylesheet is built from: the server sends the whole design (83 ms of CPU
on live, T-201's "Measure on live first") and the admin's browser builds it again, for an
identical result. A push of only tickets deploys too, which is why ticket commits wait for a code
push. Raised by the owner, 2026-12-20.

## What it should do

Decided with the owner, 2026-12-22:

- **A push that changes only `tickets/` doesn't deploy.** Cloudflare's own setting for it: the
  Worker's Settings → Build → Build watch paths, with `tickets/*` in "Exclude paths" and "Include
  paths" left at `*`. Cloudflare skips a push whose changed files all match an exclusion, and
  builds as usual for a push of 20 or more commits or 3000 or more files ("Build watch paths",
  Cloudflare's Workers docs). Only `tickets/` is excluded: the site's build reads `docs/` and
  the Markdown files at the repo's root (its public docs), and nothing reads `tickets/`.
- **Every deploy still rebuilds the stylesheet once**, as T-201 decided ("The stamp": one way,
  predictable). That's one admin page load per code deploy, which T-201 accepts as a limit.

The setting is made (2026-12-22). Cloudflare's docs don't say whether the paths count from the
repo's root or from the Worker's root directory (`/somefreq`); if from the latter, the exclusion
matches nothing and every push still builds, which the check below shows.

`docs/hosting.md` has it ("The Worker", which "Setting it up again" follows). Last step: the
commit that wrote this paragraph changes only tickets, so pushing it is the check that no build
starts (Workers → somefreq → Deployments).

## Why not a fingerprint of the builder

The first plan stamped the stylesheet with a fingerprint of the builder's code, so a deploy that
didn't change the builder kept the stored stylesheet. Each way to get one was ruled out
(2026-12-21 and 22):

- **The bundler's file name for the builder.** The builder rightly shares code with the app's
  main script: the design tokens, which the app uses too, and the bundler's own helpers. So its
  file imports the main script, whose name and export names change with any change to the app,
  and the builder's file name changes with them. Making it change only with the builder would mean
  copying that shared code into the builder's file, or splitting it into more files every visitor
  loads: duplication either way.
- **Our own hash of the builder's modules**, walked from the builder through its imports in the
  build (a prototype worked: `~/cfp-stack-parked/t207-builder-fingerprint-prototype.patch`).
  It's a mechanism of our own, and following imports isn't a guarantee in general. It held for
  this builder (its built code reads no network, files, environment, clock, randomness, locale or
  browser), but nothing keeps it true.
- **The ready-made way** is a boundary and a tool: the builder as a package of its own, with its
  dependencies declared, and a monorepo tool's hash of it and them (Turborepo's or Nx's). Too much
  to save one rebuild a deploy. Worth it only if deploys become frequent enough for that rebuild to
  matter, and then also because T-201 lets the build move to the server ("Where it runs is the
  caller's choice"): the fingerprint would have to belong to the builder, not to the site's bundle.

Mapping what the builder pulls in found T-212: every visitor downloads the build warnings' storage
rules.
