---
id: T-229
name: "Nothing reaches main until GitHub's checks pass"
epic: Small clean-ups
type: chore
state: unstarted
priority:
created: 2026-12-24
completed:
related: [T-161, T-162, T-163]
---

GitHub runs every check on a push to `main` (`.github/workflows/checks.yml`, about two minutes), but
Cloudflare deploys that push without waiting, so a change that fails still goes live. The checks
belong in GitHub alone: they were taken out of Cloudflare's build on purpose, to keep deploys fast
(owner, 2026-10-01), and aren't to go back there.

- **The checks run on a branch first:** `checks.yml` runs on every branch pushed, not only `main` and
  pull requests.
- **GitHub refuses the rest:** a ruleset on `main` that requires the `checks` status, so a commit is
  taken only once it has passed on a branch or a pull request. It's a setting on GitHub, made
  signed in as the repo's owner. Cloudflare's setup stays as it is, and no token is stored anywhere.
- **To check when it's done:** that a commit that passed on a branch can then be pushed straight to
  `main`, and whether `main` need run the same checks again.
- **Tell every session:** a push to `main` goes by a branch from then on (`CONTRIBUTING.md`).

A site of its own needs the same: Somefreq's repo (T-161), and the template a new site starts from
(T-163), where an update comes as a pull request the checks run on (T-162).
