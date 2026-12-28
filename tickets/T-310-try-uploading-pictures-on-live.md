---
id: T-310
name: 'Try uploading pictures on live'
epic: Editor
type: chore
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-302]
---

Once Somefreq runs the first release with T-302 (0.3.1). A site adds the storage to its settings
first (docs/hosting.md, "Pictures"), and its admin takes Root's update on the themes page, for the
progress bar's round ends.

- **Measure an upload's CPU at once**, near the 5 MB limit too (Workers Logs, `$workers.cpuTimeMs`): the
  free plan gives a request 10 ms. Over it, the limit comes down. On the owner's Mac the whole local
  server took about 1.5 ms for 400 KB and 10.5 ms for 10 MB.
- **A photo from a phone**, taken sideways and with its location on: the right way up, and the location
  gone.
- **Real Safari**, on a Mac and an iPhone: choosing, dropping, pasting, and an iPhone's HEIC photo.
