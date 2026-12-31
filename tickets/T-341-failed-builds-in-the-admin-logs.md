---
id: T-341
name: Failed builds in the admin logs
epic: Bigger work
type: feature
state: done
priority:
created: 2026-12-31
completed: 2026-12-31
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

## When done

Three places say nothing tells anyone of a failed build yet: docs/hosting.md ("The Worker"),
docs/sites.md ("Going live by itself") and Somefreq's README. They then say it shows on the Logs page.

## Found by the trial (2026-12-31)

- Workers Builds' API (the build list) refuses an account-owned key ("Invalid token", code 12006),
  even with Workers Metadata Read-only, which it names: it takes only a key owned by a person, so a
  site can't read its builds with its own key.
- Event Subscriptions work: queue `somefreq-deployments` with subscription `somefreq-builds`
  (source `workersBuilds.worker`, Worker `somefreq`, all four events), made with wrangler; since
  renamed `somefreq-failed-deployments`, `build.failed` only. A retried
  build sent `cf.workersBuilds.worker.build.started` and `.succeeded` within a second of each step.
  The payload has `buildUuid`, `buildOutcome`, times, and `buildTriggerMetadata` (`branch`,
  `commitHash`, `commitMessage`, empty on a retry). No link: a build's page is
  `dash.cloudflare.com/<account>/workers/services/view/<worker>/production/builds/<buildUuid>`.

## Decided (2026-12-31, owner)

- Platform-agnostic: a failed deployment is one kind of problem the platform defines ("a deployment
  failed; its log says where it stopped": not "still on its version before", as a failed stylesheet
  step comes after the code is up), written into the site's logs by one platform
  function and marked as browser reports are, so the Logs page and T-342's email read it without
  knowing the host. Neither an arbitrary log line (the page couldn't tell it apart or email on it)
  nor "builds" as their own thing (Cloudflare's word; a Node.js server may build nothing).
  "Deployment", not "update": a site's own change can fail too; the row names the version's commit.
- Each host only adds how it learns of one: Cloudflare by Event Subscriptions (`build.failed` to a
  queue the site's own Worker consumes); a Node.js host's update script would call the same function.
  Pulling the build list is out: it would tie the site's key to one person.
- Every branch's failed build is reported: `main`'s as live's, `renovate/sitefreq`'s as staging's
  (Sitefreq's own branches, known only to Cloudflare's file), any other's as a preview's. Owner:
  other branches keep being built; only developers push them, so their failures on the page are
  fine. (First decided as main and staging only, then changed the same day.)
- A staging build's page is linked by Cloudflare at `/production/previews/staging/builds/<id>`, but
  `/production/builds/<id>` opens it too (seen 2026-12-31), so one log address serves every branch.
- Somefreq's queue `somefreq-deployments` and its subscription (now `build.failed` only) are kept as
  the real ones; the logs key is back to Observability Read alone.

## Done (2026-12-31)

Released in Sitefreq 0.8.8 (0dbeeb08). Live on Somefreq: Renovate's PR 14 carried 0.8.8 and
Somefreq's consumer and README (2d2b2eb), merged as e60fcf2; its live build passed and the queue
shows `worker:somefreq` as its consumer.
