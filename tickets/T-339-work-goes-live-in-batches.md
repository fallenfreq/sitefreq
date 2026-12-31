---
id: T-339
name: Work goes live in batches
epic: Tooling
type: feature
state: done
priority:
created: 2026-12-30
completed: 2026-12-31
related: [T-274, T-312, T-313, T-336]
---

## Who it's for and the problem

The owner and every session. Since T-312 each landing ran its own release, so the browser checks ran
once a change (29 runs on 2026-12-30) and each release needed its own round on Somefreq: its checks,
merge, migrations by hand and a visit (seven rounds that evening). main didn't wait for the browser
checks, so 0.8.3, 0.8.4 and 0.8.5 were on npm, and 0.8.5 live on Somefreq, before theirs ended; a
rerun of one never starts, as land deletes its branch.

The owner (2026-12-30): "I thought something had been added to make landing easier and not block but
landing has been even harder since it has been added. And we keep having all tests pass local, then
again on staging, then again on live, the somefreq need to be updated . We need a better process".
And: "Isn't part of the issue everyone working on separate branches only having one staging and then
having to merge everything. And there's no point in us doing multiple browser tests and landing
repeatedly one after each other when the all need merging and the final needs a browser run anyway".

## Agreed (owner, 2026-12-30 and 2026-12-31)

- **Finished work lands on main straight away, with only the quick checks:** no release and no
  browser run a landing. A session lands in the background and moves on.
- **"Release" makes a real release of everything on main, and it goes live by itself.** The full
  browser run happens there, once, and the release waits for it. Somefreq's update is staging while
  its own checks run, then merges itself.
- **"Pre-release" holds a release on staging** when the owner wants to look first; a later "release"
  takes it live. (A separate "go live" step was dropped, 2026-12-31, after two reviews found it the
  hard part.)
- **Migrations run on deploy, as is usual** (2026-12-31): the site's deploy applies them, then the
  code; one that fails stops the deploy. No checks of our own around it, which would only seem safe;
  the safety is in writing one (a table rebuild tried on a copy, staging before live) and one rule of
  order: taking away what live code still reads comes a release after the code stops reading it.
- **No new skill:** the commands carry the process; the docs, CLAUDE.md and the migration skill say
  the new way.
- **Names:** `pnpm release` (`pnpm release -- --rc` for a pre-release) and `renovate/go-live.json`, the
  preset a site extends to have releases go live by themselves.

How: the plan, ~/cfp-stack-parked/t339/plan.md.
