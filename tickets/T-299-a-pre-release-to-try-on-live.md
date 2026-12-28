---
id: T-299
name: 'A pre-release to try on live'
epic: 'Split: updating a site'
type: feature
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-161, T-162, T-252, T-279]
---

## Who it's for and the problem

The owner, trying platform work on live. Somefreq lives in its own repo (T-161) and runs
only a platform release it installs from npm, so trying a change on somefreq.com means
publishing a release first. Today that would be a real release each time: `latest` on npm moves,
the platform's main takes a version commit, and a try that turns out wrong is still a version
anyone may install.

## What it should do

A pre-release, the standard way (as Vue and Vite ship betas): a version such as `0.4.0-rc.1`,
published under npm's `next` tag, so a plain install still gets the last real release. It's
published from a branch, by running the publish workflow by hand, so the platform's main doesn't
change for a try. Somefreq names the exact pre-release while the owner tries it on live, then the
real release (`0.4.0`) once it's right.

Known so far (owner agreed the direction, 2026-12-28):

- The theme checks already order a pre-release correctly: they compare versions as newer or older
  (`0.3.0` < `0.4.0-rc.1` < `0.4.0`), never by range.
- A pre-release that changes Root or Dark records that theme version in live's database. A later
  pre-release or the real release can't give the same theme version different content: the
  release script must raise it, or record pre-release theme versions in a way the real release
  doesn't clash with.
- A pre-release's migrations stay on live if it's abandoned, as a push's do today: say so where
  the steps are written.
- The release script takes a pre-release (semver's own `prerelease` and `--preid`), and the
  publish workflow a hand run from a branch with the `next` tag. A real release merged after a
  pre-release must still publish only its own version, and npm's `latest` must never point at a
  pre-release.

Not needed for T-161: the move installs live's current real release. Until this lands, a try on
live is a small real release.
