---
id: T-362
name: 'The starter job waits until the new tarballs download'
epic: 'Split: setting up a site'
type: bug
state: started
priority:
created: 2027-01-02
completed:
related: [T-348]
---

Publish's `starter` job (`starter/publish.mjs`) waits until `npm view` shows each package at the new
version, then installs the starter. On 0.10.4 (run 53304975411, 2027-01-02) `npm view` listed the
version but its install got a 404 for `@sitefreq/tsconfig-0.10.4.tgz` two minutes after it was
published: the tarball wasn't downloadable yet, and pnpm doesn't retry a 404. The job failed and was
rerun by hand. It can happen on any release.

Fix: the wait ends only when each package's tarball at the new version downloads, not when npm lists
it. Check first how others wait for a fresh release (Payload's workflow, which ours follows, and
`npm view`'s `dist.tarball`).

## What was found (2027-01-02)

- npm now answers each publish with "Your package is being processed and may take a few minutes to
  become available". For 0.10.4 `npm view` listed the versions about 5 minutes after publishing
  (0.10.3's starter job waited about 4), and the tarball still answered 404 then; the rerun, about 9
  minutes after publishing, downloaded it.
- Payload's `wait-until-package-version.sh` waits only for `npm view` to list the version (10
  minutes a package), as ours did: it doesn't cover this.
- A missing tarball's 404 carries no cache headers, so asking early doesn't keep it missing.
- The starter also installs `@sitefreq/shared` and `@sitefreq/design-system` (through api and
  client), published in the same run, with design-system at its own version: waiting on the
  starter's four direct packages at the platform's version missed them.

## The fix

The wait is for every package the release publishes (pnpm's list of the workspace's public
packages, each at its own version) to answer its `dist.tarball` with 200, up to 20 minutes by the
clock (the job's limit 30). Tried against 0.10.4 (passes at once) and with a version npm hasn't got (waits,
then fails at the limit). Done once a release's starter job passes on its first try.

Accepted limit (not seen): `npm view` reads npm's full listing, while pnpm resolves from the shorter
one npm serves installers, cached apart. If that one lagged, the lockfile step would fail with "no
matching version" though every tarball downloads; a rerun fixes it, as today.
