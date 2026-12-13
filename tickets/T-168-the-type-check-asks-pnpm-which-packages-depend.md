---
id: T-168
name: 'The pre-commit type check asks pnpm which packages a change reaches'
epic: Small clean-ups
type: chore
state: unstarted
priority:
created: 2026-12-13
completed:
related: [T-157]
---

`scripts/typecheck.mjs` decides which packages to check from the staged files with its own
hand-written map of which package uses which (a change in `design-system/` checks shared, the
API, the client and Somefreq). Each new package or dependency is added to it by hand, and one
missed means a check skipped before a commit; T-157 added three lines to it. pnpm already knows
the graph from each package's `package.json`: with a `type-check` script in every package,
`pnpm --filter "...{./<changed folder>}" type-check` checks a changed package and everything that
depends on it. The API's scripts, checked with their own settings today, need a home in that
(their own script, or a package of their own).
