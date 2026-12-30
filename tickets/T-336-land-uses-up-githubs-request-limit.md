---
id: T-336
name: Land uses up GitHub's request limit
epic: Tooling
type: bug
state: started
priority:
created: 2026-12-30
completed:
related: []
---

## What happens

On 2026-12-30 at about 20:05 GMT the owner's GitHub account ran out of its 5,000 API requests for
the hour, so `gh` was refused for every session and tool until the hour passed. `pnpm land` waits
for the checks with `gh run watch`, which by default asks GitHub every few seconds, four requests or
more each time (the run, its jobs, its workflow, each job's notes). Measured on a run with one job:
23 requests in 30 seconds, about 2,800 an hour for one watch. Within the hour three lands and
several plain watches from two sessions overlapped.

## What should happen

A land's wait costs little: its watch asks every 15 seconds (about 960 requests an hour, so five
can overlap within the limit), and notices the checks ending at most 15 seconds later, against a
check run of 10 to 20 minutes (owner, 2026-12-30: quick, but not out of requests).

## How to see it

`GH_DEBUG=api gh run watch <a run in progress>` for 30 seconds, counting the "Request to" lines.
