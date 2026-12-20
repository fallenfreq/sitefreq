---
id: T-207
name: Only a deploy that changes the stylesheet's builder rebuilds the stylesheet
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-20
completed:
related: [T-201, T-203, T-206]
---

## Who it's for and the problem

Site owners and admins. The stored stylesheet carries the stamp of the deploy that built it, and
an admin's page rebuilds it when the stamps differ (T-201). So every deploy rebuilds it, even one
that changed nothing the stylesheet is built from: the server sends the whole design (83 ms of CPU
on live, T-201's "Measure on live first") and the admin's browser builds it again, for an
identical result. A docs-only push does it too, which is why ticket commits wait for a code push.
Raised by the owner, 2026-12-20.

## What it should do

- The stamp is the builder's own fingerprint: a hash of the code that builds the stylesheet (and
  what it imports), not the deploy's. A deploy that doesn't change that code keeps the stamp, so
  nothing is rebuilt. Vite already names a loaded-on-demand file by a hash of its contents, which
  may serve as the fingerprint: check first that it changes when anything the builder imports
  changes, and only then.
- Whatever T-206's warnings and T-203's push-deploy rebuild need from the stamp still holds.
