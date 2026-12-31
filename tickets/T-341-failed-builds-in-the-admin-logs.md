---
id: T-341
name: Failed builds in the admin logs
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2026-12-31
completed:
related: [T-332, T-339, T-342]
---

## Who it's for and the problem

A site's admin. Since T-339 a site takes Sitefreq's releases by itself: Renovate's update merges
once its checks pass, and Cloudflare's build deploys it. A build that fails on live (a migration
that stops, a deploy that fails) leaves the site on its version before, and nobody is told: it
shows only as a red cross on the commit in GitHub and in Cloudflare's dashboard. Cloudflare has no
plain notification for it; its own way is Event Subscriptions (build events sent to a queue, with
a Worker that passes them on).

The owner (2026-12-31): failed builds belong in the admin's Logs page (T-332), and emailed once a
site can send email (T-342).

## What it should do

The admin Logs page shows a failed build among its problems: when, which commit, and the step that
failed, with a link to the build's log in the provider. Builds are one more source for the page's
reader, as T-332 planned for other sources. Once T-342 is done, a failed build also emails the
site's admin.

## Questions when picked up

- What Cloudflare gives: Workers Builds' API (a build list with each build's state and log), or
  Event Subscriptions, and which permission the site's read-only key needs for it.
- Whether a site without Cloudflare's builds (another host) gets nothing here, said on the page.
