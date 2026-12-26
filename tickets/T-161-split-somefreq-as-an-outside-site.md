---
id: T-161
name: 'Split, stage 4: Somefreq as an outside site'
epic: 'Split: Somefreq as an outside site'
type: feature
state: unstarted
priority:
created: 2026-12-12
completed:
related: [T-151, T-157, T-158, T-159, T-160, T-162, T-163, T-164, T-165]
---

A placeholder for one stage of the platform split. The stages, in order: the site apart from the platform (T-165, then T-151 to T-158), safe setup and themes (T-159), a release others can install (T-160), Somefreq as an outside site (T-161), updating a site (T-162), setting up a site (T-163); the design system on its own comes later (T-164). When a stage starts, its part of the plan is checked against the code of the day and cut into session-sized tickets, and this one is closed.

Agreed for this stage: this repo, with its history, stays the platform's, renamed Sitefreq in
stage 1 (T-165). Somefreq moves to a new small repo, starting from its own package (T-157), and
installs the platform as any site would. Its deploys (the Cloudflare Pages project, today built
from this repo) move to the new repo, with checks running before anything goes live. The tickets
move to the repo their code is in at the same time.

## The plan's part

As the owner's plan (9 November 2026) has it, written against the code of 13 October; the experiments and probes it cites are kept by the owner outside the repo, in `~/cfp-stack-parked/platform-split-handover/x/`.

### Future independent-site check

Install exact archives and declared dependencies outside the workspace, with no source aliases,
workspace links or checkout access. Use different branding/navigation/home data and a site-owned
component; also test empty config. Give it its own database/settings, without Somefreq resources
or a map key. Check build/types/assets, core/account/editor routes, saved JSON/HTML, generated
styles and editor navigation/history. Mock auth does not prove Zitadel login.
