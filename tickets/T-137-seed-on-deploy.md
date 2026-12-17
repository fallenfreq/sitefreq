---
id: T-137
name: 'Seed on deploy'
epic: Ideas, not decided
type: idea
state: unstarted
priority:
created: 2026-10-18
completed:
related: [T-180]
---

**Seed on deploy,** right after migrations, once migrations run on deploy (today both are run
by hand). Only when what the seed writes changes (the seed has no version of its own since
2026-12-17: each theme has its file's), and not once themes are edited live: a seed replaces the
whole design. Likely moot: the seed is for this development stage, and themes are installed from
files once T-180 is done.
