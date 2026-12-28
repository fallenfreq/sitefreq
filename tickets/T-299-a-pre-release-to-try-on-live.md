---
id: T-299
name: 'A pre-release to try on live'
epic: 'Split: updating a site'
type: feature
state: done
priority:
created: 2026-12-28
completed: 2026-12-28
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

## Decided (2026-12-28)

- **On main, not from a branch** (owner: "if this is conventional and how others do it"): Vue's and
  Vite's beta tags are all on their main branch. A pre-release that might be dropped would leave live
  with theme versions and migrations main never learns of; on main everything follows on from it.
- **npm's tag is `rc`**, the pre-release word, as Vue's and Vite's are, not `next`. The publish
  command chooses it, so a publish by hand does too.
- `pnpm sitefreq:release <word> --rc` makes the next `-rc.N` (from 1); a release without `--rc` after
  it is the real one. A real release takes a pre-release spec version to its own, so it ships no
  package at a pre-release version. The last change for themes, raised in a pre-release, stays that
  pre-release's version. Root's and Dark's versions stay plain.
- A Sitefreq version may be `MAJOR.MINOR.PATCH-rc.N` wherever one is stored (the release record, a
  theme file's `engines`). That's a change to the theme file's format, so this ships as a real
  release (0.3.2) before any pre-release, which also gives a site rolled back from a pre-release a
  version that reads its theme files.

Accepted limits:

- From 1.0.0, a name deprecated in a pre-release can be removed in the next release, though no real
  release carried the warning (the check reads the last record only). On 0.x the rule doesn't apply.
- While a pre-release is out, a fix ships as the next pre-release or the real release (Vue uses
  maintenance branches for that).
- A real version whose publish failed and wasn't run again would go out under `rc` with the next
  pre-release; the steps already say to run a failed publish again.
