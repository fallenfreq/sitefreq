---
id: T-201
name: 'The stylesheet built when themes change, not when asked for'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-18
completed:
related: [T-163, T-180, T-190]
---

## Who it's for and the problem

A site owner on Cloudflare's free plan, which allows 10 ms of CPU a request (waiting on D1 doesn't
count). Most site owners bring a free account (T-163). Building the stylesheet took 145 and 173 ms
of CPU on live (2026-12-18, `wrangler tail`; 17–30 ms warm on the laptop). It works only because
Cloudflare lets a Worker go over "infrequently", without saying how often. If it goes over
consistently, visitors get error 1102. Today a build happens on any request that reaches a new
server instance after the edge cache expires.

## What it should do

- The stylesheet is built when what it reads changes (a theme installed, edited, turned on or off,
  the vocabulary, the collapse thresholds), then stored. A request sends the stored text, well
  under 10 ms.
- A new release changes the fixed CSS, so the stored stylesheet carries the version of the code
  that built it, and a release rebuilds it.
- The build, and T-180's checks before it, run where the free plan allows them. Not in a queue:
  tested on the free plan (2026-12-18, a throwaway Worker, the same fixed work run as a request
  and as a queued job), both were cut off at about 2 s of CPU (`exceededCpu`), and a third queued
  job in a row was cut at 50 ms. The leniency is a budget that repeated over-runs use up, not a
  higher limit. Left: the owner's browser checks and builds, and the server keeps only the cheap
  checks (only the owner can install), or the site needs Workers Paid (30 s). The owner decides.
- Run as a command (the seed, T-180's first form), all of it happens on the owner's machine.
