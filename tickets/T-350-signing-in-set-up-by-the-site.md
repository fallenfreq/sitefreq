---
id: T-350
name: 'Signing in set up by a site itself'
epic: 'Split: setting up a site'
type: feature
state: done
priority:
created: 2027-01-01
completed: 2027-01-01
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

- It checks first that an account in the service user's organisation has the owner's email, verified.
  If none does, the press says so with the two fixes (make the account and verify its email, or
  correct the email in the site's settings), and the next press tries again. It makes no account.
  Only a verified email counts (owner, 2027-01-01, when picked up): anyone can register an account
  with the owner's address on Zitadel's sign-in page, but can't verify it, so it would otherwise get
  `admin`, or stop setup as a second account.
- With the service user's key, it finds the one project the owner made and gave it Project Owner
  on (T-163, its decisions: signing in), and fills it in: the `admin` role and a web app (code and
  refresh, and for each of the site's addresses a return address and its home page as the address
  to come back to after signing out); then it gives `admin` to that account. Zitadel refuses to end
  its session for a sign-out address the app doesn't list, and shows an error instead (owner,
  2027-01-01, when picked up: the ticket had only the return addresses).
  If it owns no project, or more than one, the press says so with the fix. Most of its calls
  (management v1) were tried with only Project Owner (T-163, its trials); still to try before
  release, on a throwaway project with the owner's yes: reading the project's roles
  (`projects/{id}/roles/_search`) and apps (`projects/{id}/apps/_search`), the grants search with a
  project query beside the user's, the user search's `TEXT_QUERY_METHOD_EQUALS_IGNORE_CASE`, and
  its `isEmailVerified`, and the app made or updated with sign-out addresses. The project's roles aren't asserted
  (owner, 2027-01-01, when picked up): sign-in asks for its own project's roles by name, and Zitadel
  then gives them whether assertion is on or not (its user info code, `prepareRoles`).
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
  host, T-349): a press after the list changed brings the app's return and sign-out addresses into line, and
  the group records the list it last set, so a press calls Zitadel only when they differ.
- The key stays after setup, for the return addresses and a new secret (T-163, its decisions:
  signing in). When Zitadel refuses it (ended, or deleted), the press says so and where to put a new
  one, as it does for a missing email.
- Zitadel's address keeps its name, `OIDC_ISSUER`; the service user's key is `ZITADEL_SERVICE_TOKEN`
  and the owner's email `ADMIN_EMAIL` (the owner's names, 2027-01-01).

What's Zitadel's stays behind the sign-in provider (`api/src/auth/provider.ts`).

## Built (2027-01-01)

Built and reviewed (plan twice, code, then its fixes). Left: the live run of the calls listed above as
untried, with the owner's yes, then land after T-349. That a Sign in press cut off mid-setup still
finishes it (kept alive past the response) is checked by reading only: Node can't cancel a request as
Workers do.

## Live run (2027-01-01): finding the owner by email is refused

On a throwaway project in the owner's Zitadel (deleted after), with a service user given the one
project role Zitadel's console offers, **Project Owner Global** (the members API lists only
`PROJECT_OWNER_GLOBAL` and `PROJECT_OWNER_VIEWER_GLOBAL`; T-163's trial gave `PROJECT_OWNER` by the
API with an Org Owner key, which an owner in the console can't): the projects search, the roles and
apps searches, adding `admin`, making the app with sign-out addresses, changing its addresses, the
grants search with a project and a user query, and giving `admin` by the user's id (again: 409,
already there) all work. The user search by email, exact or ignoring case, is refused: 403 "No
matching permissions found". So setup stops at finding the owner. Not landed until that's settled.

Settled (owner, 2027-01-01): the plan stays (admin chosen by `ADMIN_EMAIL`, given in Zitadel, the
owner already admin after their first sign-in, never the first to open the site); only how the owner
is found changes. Setup no longer looks for them: their first sign-in with `ADMIN_EMAIL` verified,
from an account in the project's organisation, gives them `admin` before their session is made
(docs/auth.md, "Zitadel (the current provider)"). The organisation check came from the plan's
review: the search was limited to the organisation, and another organisation's admin can make an
account with any email already verified. Decision 22's message for an email that isn't found goes:
a sign-in can't tell the owner on another account from any visitor. Tried live the same day with a real
sign-in, on a throwaway project (deleted after) whose service user had only Project Owner Global,
the site on this Mac over https: the press set sign-in up (the project and its organisation found,
`admin` added, the app made); an account signing in whose email wasn't `ADMIN_EMAIL` got no roles;
with `ADMIN_EMAIL` set to it, the same account's next sign-in came back with `admin`, Zitadel showed
the grant, and the admin area opened.
