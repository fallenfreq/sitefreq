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
- Everything is set on the platform's Email page, the password too, kept sealed in the site's
  database. (First a Worker secret set with Wrangler; changed the same day, as the provider or the host
  could be another.)
- The page is a summary with one switch, whose boxes show only while something is changed.
- A failed deployment to live or staging (T-341) is the first email. A preview's isn't sent.

## Built (2026-12-31)

Sending with a mail account, the Email page, alerts and the failed deployment's email
(docs/hosting.md, "Email").

## Cloudflare's own email, as a switch

Still to do. What the owner wants (2026-12-31): nobody goes to Cloudflare for a key. Automatic setup leaves a site either
sending already or needing only the switch, and the platform does the rest itself, given permission.

- The hosting says whether it has email built in. If it does, the page offers it with the switch, and
  "Sent with" chooses between it and a mail account; if not, neither shows. One file knows Cloudflare.
- The site holds a Cloudflare permission for email alone, which setup gives it (T-163), sealed as the
  mail account's password is. With it the platform turns the domain on for sending, sees to its DNS
  records, says when it's ready, and registers an alerts address, showing "Waiting for you to confirm"
  until its link is followed.
- Sending itself needs no key: a `send_email` binding in the site's `wrangler.toml`, which deploys
  whether or not the domain is set up. What's refused has its own codes (`E_SENDER_DOMAIN_NOT_CONFIGURED`,
  `E_EMAIL_SENDING_NOT_READY`, `E_RECIPIENT_PLAN_RESTRICTED`).

Read in Cloudflare's docs and Wrangler 4.176's commands, not tried:

- A domain is turned on by `POST /zones/{zone}/email/sending/subdomains` (`wrangler email sending
enable`), its records read and fixed by that subdomain's `/dns`. Whether turning it on also adds the
  records isn't said.
- An address is registered by `POST /accounts/{account}/email/routing/addresses` (`wrangler email
routing addresses create`); its `verified` is empty until confirmed.
- The permissions are Email Sending Write, which can be for one zone, and Email Routing Addresses Write,
  for the account.
- On the free plan it sends only to confirmed addresses: enough for alerts, not for visitors, which
  needs the paid plan.
- Turning on a domain that has no DMARC record adds one of `p=reject`, which can stop mail the domain's
  other services send. One that's there is left alone, so a gentler one goes in first. somefreq.com has
  none (2026-12-31), and its mail is Zoho's.

To try on a real domain, with the owner's yes, before building it. Somefreq was set up before this, so
its permission is made by hand, as its Logs key was.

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
  2024-09-23 and 2026-12-01, 465 to Cloudflare's own mail server too.
- The trial's bundle was 119 KB gzipped at most.

- With its own connection the library works on Cloudflare's local runtime from 2024-09-23 on (the
  whole server started on it, and not on 2024-08-29): an email sent on port 465 and by STARTTLS to a mail
  server here, a wrong certificate refused before the password, a silent server given up on after 10
  seconds, before or after it connects.

## Questions left

- Somefreq's compatibility date (2024-08-29) has to move before it takes this release.
- Somefreq's `SMTP_OUT_SERVER` and `SMTP_OUT_PORT_TLS` settings go: the page has them now.
- Try a real email, signed in, from Cloudflare itself (not only its local runtime), and read the
  request's CPU time: loading the library took about 13 ms in Node on this Mac, and the free plan gives
  a request 10 ms.

## Accepted limits

- Set-up signs in but doesn't try the From address: "Send a test" shows one that's refused.
- Only port 465 is secure from the start; another service's own such port (2465) can't be used.
- The page has one alerts address. When it takes more: its box, and a test that names those refused, as
  one refused among several counts as sent.
