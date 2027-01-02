---
id: T-342
name: The site sends email
epic: Bigger work
type: feature
state: done
priority:
created: 2026-12-31
completed: 2027-01-02
related: [T-162, T-163, T-341, T-346, T-351]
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

2027-01-02: Cloudflare's own email as the second way ("The switch, cut"; docs/hosting.md, "Email"), with
the key's reasons worded once for the Logs and Email pages. Released as 0.10.1; live on Somefreq
2027-01-02 (its binding, #22; its key now from the Hosting page's link).

## Cloudflare's own email, as a switch

Still to do. What the owner wants (2026-12-31): nobody goes to Cloudflare for a key. Automatic setup leaves a site either
sending already or needing only the switch, and the platform does the rest itself, given permission.

Changed (owner, 2027-01-01, T-163): a site on its owner's account goes to Cloudflare once, for
the site's one Cloudflare key. Setup can't give it: the key the deploy runs with can't make keys
(tried), and handing the site that key would let it replace its own code. On the hosted plan
nobody goes (T-346).

- The hosting says whether it has email built in. If it does, the page offers it with the switch, and
  "Sent with" chooses between it and a mail account; if not, neither shows. One file knows Cloudflare.
- The site's one Cloudflare key, pasted once in the admin from a filled-in link that asks for
  everything the site uses (T-163), holds the email permissions too, sealed as the mail account's
  password is. With it the platform turns the domain on for sending (which adds its DNS
  records), says when it's ready, and registers an alerts address, showing "Waiting for you to confirm"
  until its link is followed ("The switch, cut").
- Sending itself needs no key: a `send_email` binding in the site's `wrangler.toml`, which deploys
  whether or not the domain is set up. What's refused has its own codes (`E_SENDER_DOMAIN_NOT_CONFIGURED`,
  `E_EMAIL_SENDING_NOT_READY`, `E_RECIPIENT_PLAN_RESTRICTED`).

Tried on somefreq.com (2026-12-31, the owner's yes, with Wrangler 4.176's own sign-in, sending
through the binding from a Worker run locally; raw output in `~/cfp-stack-parked/t342/trial`):

- A domain is turned on by `POST /zones/{zone}/email/sending/subdomains` (`wrangler email sending
enable`), which added its records too, all under `cf-bounce`, within 25 seconds. The mail service's
  own records (Zoho's) were left as they were. Cloudflare gave the domain an earlier created date, so
  it may have been turned on again, not for the first time. Wrangler's sign-in isn't the site's key,
  so whether Email Sending Write alone adds them was to try with the key (it does: tried 2027-01-01).
- A DMARC record of `p=none`, added first by hand, was left alone, and Cloudflare calls the records
  configured. Without one it adds `p=reject` (its docs), which can stop mail the domain's other
  services send. The platform doesn't check for one ("The switch, cut").
- An address is registered by `POST /accounts/{account}/email/routing/addresses` (`wrangler email
routing addresses create`). The one the account signs in to Cloudflare with is confirmed at once.
  Registering it again changes nothing and isn't refused.
- An address not registered, or confirmed only seconds ago, is refused with `E_RECIPIENT_NOT_ALLOWED`,
  not the plan's own code. It was still refused a second or two after it was confirmed, and sent to
  about 20 seconds after.
- Any other address is emailed a link by that call and waits, unconfirmed. Calling again sends another
  link ("Send the link again"), but is refused (code 2025, "sent too recently") for a while: refused
  just under 5 minutes after the first, accepted just over 7 after.
- The link still worked over an hour and a half after it was sent. The list of addresses then gives the
  time it was confirmed, in place of `pending`, which is how the page can tell.
- Cloudflare's email doesn't name the site, and speaks of "Email Routing" and "forwarded emails", so the
  page has to say that the link comes from Cloudflare.

Read in Cloudflare's docs, not tried:

- `GET .../subdomains/{id}/dns/status` says whether the records are right (`ready`, `unconfigured`,
  `unlocked`, `misconfigured`), and `POST .../subdomains/{id}/dns` adds missing ones, refusing where
  others are in the way. A domain just turned on may refuse with `E_EMAIL_SENDING_NOT_READY`.
- The permissions are Email Sending Write, for the zone, and Email Routing Addresses Write, for the
  account.
- On the free plan it sends only to confirmed addresses: enough for alerts, not for visitors, which
  needs the paid plan.

Tried with a key made from T-351's link, its three permissions alone (2027-01-01, the owner's yes; the
key deleted after): it finds the site's zone by name (`GET /zones?name=`), lists the domain's sending
and reads its DNS status (`ready`). Sending switched off by Wrangler took the bounce MX records away and
left the DKIM one; switched on again by the key (`POST .../subdomains`, `{"name": "somefreq.com"}`), the
records were back and the status `ready` within 6 seconds. It lists the account's addresses and
registers one already confirmed without a change. So nothing the switch needs is missing from the key.
The status lists `_dmarc` as `p=reject` among its records, though the domain's own `p=none` counts.

How a site gets its permission: settled in T-163 (2027-01-01). Cloudflare's "Connect" sign-in returns
only to exact addresses it lists, so it can't serve sites on their owners' accounts; each site's one
Cloudflare key is pasted once from a filled-in link (T-351), and this switch is built after it.
Somefreq's permission is made by hand, as its Logs key was, until then.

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

## The switch, cut (owner, 2027-01-01)

- A second way, chosen under "Sent with", offered only when the site's Wrangler config has the
  `send_email` binding (as failed deployments are reported only when it consumes the queue). A site
  sending with its mail account keeps it: nothing switches by itself.
- Turning the domain on is one press on the Email page, with the site's key; the page then says
  whether it's ready.
- Not ready: the page says so and links to the domain's email sending in Cloudflare's dashboard,
  where a record in the way is put right. No list of records to add, and no call adding them: the key
  may not edit DNS, and turning on adds them itself (tried); one in the way is rare.
- No DMARC check, and no sentence about it on the form. A domain without a DMARC record gets
  Cloudflare's strict one (`p=reject`) when sending is turned on; an owner who wants another adds
  theirs first, and it's kept. A check would ask every owner without one for a manual DNS step, to
  guard the rare domain whose other senders aren't set up properly, which a technical owner knows
  about and a non-technical one couldn't act on. The hosting doc's "Email" says it in a short
  paragraph, linking to Cloudflare's page on it.
- Saving the alerts address registers it; "Waiting for you to confirm" shows until it's confirmed,
  saying the link comes from Cloudflare.
- Cloudflare's confirmed list (the free plan sends only to those) needs no instructions: the
  platform registers each address it sends to when it's saved, and an address added by hand in
  Cloudflare does nothing for the site.
- Not built: "Send the link again" as its own button (saving the address again sends one; within a
  few minutes of the last, Cloudflare's "sent too recently" is taken as sent, as the earlier link still
  works, and no new one goes), and email to visitors.
- A mail account's CPU time on Cloudflare isn't measured first (owner): emails are rare, and an odd
  request over the free plan's 10 ms is allowed.
- Cloudflare's list of addresses is read through every page (20 a page): more than one page is
  unlikely on a site owner's own account, but the hosted plan puts many sites' addresses in one account
  (owner, 2027-01-02: kept for the hosting we'll offer).

## Accepted limits

- Set-up signs in but doesn't try the From address: "Send a test" shows one that's refused.
- Only port 465 is secure from the start; another service's own such port (2465) can't be used.
- Cloudflare's confirmation link can be sent again only by saving the address again, and not for a
  few minutes after the last.
- An email through Cloudflare to several people, one of them not confirmed, is likely refused whole
  (untried). Alerts have one address, so it can't happen yet; when the page takes more, each person
  gets their own email, and the send answers who it went to.
- The page has one alerts address. When it takes more: its box, and a test that names those refused, as
  one refused among several counts as sent.
