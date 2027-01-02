---
id: T-362
name: 'The starter job waits until the new tarballs download'
epic: 'Split: setting up a site'
type: bug
state: unstarted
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
