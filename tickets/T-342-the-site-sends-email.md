---
id: T-342
name: The site sends email
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2026-12-31
completed:
related: [T-341]
---

## Who it's for and the problem

A site's admin. The platform can't send email for a site, so it can't tell the admin anything
outside the app (a failed build, T-341) or send visitors anything on the site's behalf.

The owner (2026-12-31): "a way for an admin to set up email in general through the admin area so
that the platform could send emails on behalf of the client".

## What it should do

An admin sets up the site's email in the admin area: who it's sent from and how, checked by a test
email. The platform then has one way to send email for the site, which its own features use, the
first being a failed build (T-341).

## Questions when picked up

- Which providers first (Cloudflare's Email Service, or any SMTP server, as Somefreq already has
  SMTP settings), behind one shape so another provider is one more file, as signing in and logs.
- Where the key is kept (a Worker secret, as the logs key) and what the admin page can change
  itself.
- Who receives the platform's own emails: the site's admins, or an address set on the page.
