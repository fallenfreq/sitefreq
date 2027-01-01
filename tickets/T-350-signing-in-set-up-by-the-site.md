---
id: T-350
name: 'Signing in set up by a site itself'
epic: 'Split: setting up a site'
type: feature
state: unstarted
priority:
created: 2027-01-01
completed:
related: [T-163, T-181, T-348, T-349, T-351, T-352]
---

## Who it's for and the problem

A site signs people in through Zitadel with a web app registered for it there, whose ID and secret
the site holds (docs/auth.md, "Zitadel"). On Somefreq those were made in Zitadel's console and set
as the host's secrets by hand. A site made by the Deploy button (T-348) has only what its owner
typed into Cloudflare's form: Zitadel's address, a service user's key and the owner's email, as the
Worker's secrets. The build doesn't see them (T-163, its trials), so only the running site can use them.

## What it should do

The first time someone presses Sign in, until its setup is finished (T-163, its decisions:
signing in):

- It checks first that an account in the service user's organisation has the owner's email. If none
  does, the press says so with the two fixes (make the account, or correct the email in the site's
  settings), and the next press tries again. It makes no account.
- With the service user's key, it finds the one project the owner made and gave it Project Owner
  on (T-163, its decisions: signing in), and fills it in: its roles asserted, the `admin` role, and
  a web app (code and refresh, a return address for each of the site's addresses); then it gives `admin` to that account.
  If it owns no project, or more than one, the press says so with the fix. Tried with the same calls
  (management v1) and only Project Owner: everything but asserting the roles, which wasn't tried
  (T-163, its trials); if Project Owner may not, the guide has the owner tick it.
- Setup is a run of steps, each reading what's there and making only what's missing or can't be
  used, as the deploy does, with one request at a time doing it. Setup is finished when the saved
  group opens and records that `admin` was given (no mark of its own), so a press after any stop,
  or two at once, carries on from where it got to, and so does one after the group is lost. Zitadel gives an app's secret only when it makes the app, so the group is saved as soon as
  the secret is in hand, and a saved secret that's missing or no longer opens (the session secret
  changed) gets a new one from Zitadel: the same step, so sign-in mends itself then too.
- It keeps sign-in's settings as one group, the project's and app's IDs and the app's secret,
  sealed in its database with the sealer mail passwords use (docs/auth.md, "Tokens at rest").
- Sign-in settings in the host's settings win as a group (T-163, its decisions: where a secret is
  kept, which this ticket writes into docs/hosting.md, "Settings", as it's built before T-351), so
  Somefreq's stay as they are and nothing is set up.
- docs/auth.md's "Zitadel" and "Settings" say how a site made by the button gets sign-in (the
  project the owner makes, the two new settings, the group in the database), beside Somefreq's set
  by hand.
- The return addresses follow the site's addresses (`APP_ORIGINS`, which its deploy reads from the
  host, T-349): a press after the list changed brings the app's return addresses into line, and
  the group records the list it last set, so a press calls Zitadel only when they differ.
- The key stays after setup, for the return addresses and a new secret (T-163, its decisions:
  signing in). When Zitadel refuses it (ended, or deleted), the press says so and where to put a new
  one, as it does for a missing email.
- Zitadel's address keeps its name, `OIDC_ISSUER`; the service user's key is `ZITADEL_SERVICE_TOKEN`
  and the owner's email `ADMIN_EMAIL` (the owner's names, 2027-01-01).

What's Zitadel's stays behind the sign-in provider (`api/src/auth/provider.ts`).
