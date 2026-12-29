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

- ~~**Measure an upload's CPU at once**~~, done 2026-12-28 (Workers Logs, `$workers.cpuTimeMs`): a
  12-megapixel photo, sent as 236 KB, 5 ms; 1 MB 5 ms; 2.5 MB 7 ms; 4.9 MB 12 ms twice, over the free
  plan's 10 ms though answered. The limit came down from 5 MB to 3 MB (2026-12-29). Only a GIF or an
  SVG gets near it: a photo is made smaller first.
- **A photo from a phone**, taken sideways and with its location on: the right way up, and the location
  gone.
- **Real Safari**, on a Mac and an iPhone: choosing, dropping, pasting, and an iPhone's HEIC photo.
