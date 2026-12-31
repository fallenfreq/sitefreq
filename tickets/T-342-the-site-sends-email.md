---
id: T-342
name: The site sends email
epic: Bigger work
type: feature
state: started
priority:
created: 2026-12-31
completed:
related: [T-162, T-163, T-341]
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

## Decided when picked up (2026-12-31, owner)

- Email is optional: a site is set up without it, and an admin turns it on afterwards from the admin
  area.
- The platform doesn't know which provider sends: one shape for sending, a provider behind it, as
  signing in and the logs.
- The first provider is SMTP, the site's own mail account: one file for Zoho (Somefreq's settings
  name it), most other mail services and Cloudflare's own service.
- The account's password is a Worker secret, set with Wrangler. The admin page can't show it.

## Wanted next (owner, 2026-12-31)

Cloudflare's email set up and linked by itself, turned on from the admin area. Read in Cloudflare's
docs, 2026-12-31, not tried:

- A domain can be added for sending through its API (Email Sending REST API), its DNS records too.
- A Worker can send through a `send_email` binding, with no password to keep.
- On the free plan it sends only to addresses verified in the account: enough for the site's admin
  (T-341), not for visitors, which needs the paid plan.
- Adding a domain that has no DMARC record adds one of `p=reject`, which can stop mail the domain's
  other services send (such as Zoho's) if it isn't signed for the domain. Check before turning it on.
- It changes the site's Cloudflare account, so the admin has to give permission: the same "Connect
  Cloudflare" question as T-163's.

## Who gets the platform's emails (owner, 2026-12-31)

One "Send alerts to" address on the Email page for now, built so that more addresses, and different
people for different kinds of email, can be added later:

- Every email the platform sends to the site's own people says its kind (the first: a failed build,
  T-341). The code sending it names the kind, never an address.
- Who gets what is a table with a row for each kind and address. Several addresses, or an address for
  one kind only, are more rows: the page changes, the table and the senders don't.
- It isn't one of the Data page's entries: those are sent to every visitor with every page.

## Measured (2026-12-31)

Nodemailer 11.4.1 in Cloudflare's local runtime, connecting securely to Zoho's and Gmail's mail servers
without signing in or sending:

- It doesn't start on the date sites had, 2024-08-29 (no `node:fs`). The owner agreed to move it on, and
  to keep it moving (T-162): 2026-12-01 here. Somefreq has to have the newer date before it takes this
  release, or its server won't start.
- On newer dates it looks up the server's address itself and connects to that by number, which failed on
  port 465 each time. Given a connection opened by name (its `getSocket`), 465 and 587 both connect on
  2024-09-23 and 2026-12-01, 465 to Cloudflare's own mail server too. That connection needs a time limit
  of its own, and a check that a server with the wrong certificate is refused.
- The trial's bundle was 119 KB gzipped at most.

## Questions left

- What the admin page can change itself, and where that's kept: who it's sent from, at least.
- Somefreq's settings name Zoho's server and port, but no user name; its password isn't in Cloudflare
  yet.
- Try a real email, signed in, from Cloudflare itself (not only its local runtime).
