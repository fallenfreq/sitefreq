# Sign-in: sessions held by our server

How signing in works, and why. Designed 2026-10-04, reviewed by three agents (security, fit with
this stack, simplicity) and checked against Zitadel's own examples.

## Why

When the browser signed in with Zitadel itself, you had to sign in again in every new tab, and
after closing one:

- The browser kept the sign-in tokens per tab (session storage on live). A new tab had none.
- Restoring sign-in from a hidden frame can't work: Zitadel refuses to be framed and keeps its own
  cookie same-site (its defaults), and Safari and Firefox block the cross-site cookie anyway.
- Our server kept nothing: every protected call carried the token and the API asked Zitadel about
  it each time (introspection).

It also left the browser holding a token that could change your Zitadel account (the account
page called Zitadel's API directly), and its sign-in libraries were unmaintained.

## The shape

Our server signs you in with the identity provider (Zitadel), keeps the provider's tokens itself
and refreshes them. The browser gets only our own cookie, which every tab sends. The browser never
sees a provider token and never calls the provider's API; it calls ours, and ours calls the
provider on your behalf.

This is the "backend for frontend" pattern, ranked most secure by RFC 10017 / BCP 212 (Aug 2026)
and recommended by Zitadel for apps on Cloudflare Workers. Zitadel's official examples
(`zitadel/example-auth-nextjs`, `example-auth-hono`) have the same shape: a Web app, code flow +
PKCE + client secret, `openid-client` for refresh and sign-out, the server calling Zitadel with the
stored access token. We differ where they're weaker (see "Decided against").

## The provider boundary

Ports and adapters: the rest of the app depends on a small contract written in our terms, and one
adapter fulfils it with Zitadel. Another provider means another adapter that meets the same
contract, and a changed import and call where the adapter is chosen.

- The client already knows no provider: it talks only to our API (`session.get`, `account.*`,
  `/auth/login`, `/auth/logout`).
- Sign-in is a standard (OpenID Connect), so most of it is shared by any compliant provider.
  Sessions, cookies, sealing and the cross-site check are ours and don't care who the provider is.
- What differs per provider lives in its adapter: extra scopes, where roles come from (mapped to
  our roles, e.g. `admin`), sign-out details, the account API, which is entirely
  provider-specific, and setting sign-in up for a site that does it itself ("Zitadel").

The contract (`api/src/auth/provider.ts`):

- `IdentityProvider`: the sign-in address, finishing sign-in (which returns our user: `subject`,
  name, email, roles, `authTime`, `providerSessionId`, and the tokens), refresh, checking the user
  is still valid, revoking, the sign-out address.
- `AccountProvider`: your profile, the email change, and each later account feature.
- `SignInSetup`: the settings the host names, which win as a group; what's stored and when it's
  ready; and the setup's run, which answers the settings or a `SetupProblem` carrying its fix in the
  adapter's words.

Shaped by what we use now, not a general identity SDK. Not solved by it: moving users to another
provider (their ids differ) and every session ending once; those are migration tasks.

## Server

### Files

| File                                | Its one job                                                                                                                                                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/src/auth/provider.ts`          | The contract: `IdentityProvider`, `AccountProvider`, `SignInSetup` and the types they return, in our terms. Its only code is the genders' list, which the account form's check reads too, and `SetupProblem`. |
| `api/src/auth/oidc.ts`              | The standard OpenID Connect part of `IdentityProvider`, for any compliant provider (`openid-client` 6), with hooks for scopes and for claims → our user.                                                      |
| `api/src/providers/zitadel.ts`      | With zitadelSetup.ts, the only code that knows Zitadel: its scopes, its role claim → our roles, and its `AccountProvider` (Zitadel's user API).                                                               |
| `api/src/providers/zitadelSetup.ts` | Its `SignInSetup`: the host's group of settings, and setting sign-in up through Zitadel's management API.                                                                                                     |
| `api/src/auth/index.ts`             | Puts sign-in together from its settings: chooses the adapter (its imports and calls), cookies, origins, the session store.                                                                                    |
| `api/src/auth/signInSettings.ts`    | Where sign-in's settings come from: the host's, else the site's own, sealed in D1 and set up on a Log in press (one request at a time).                                                                       |
| `api/src/auth/sessions.ts`          | Session rows in D1: create, read, refresh (one at a time), re-check, end. Uses `IdentityProvider`. No HTTP.                                                                                                   |
| `api/src/auth/sealing.ts`           | Encrypting what's kept secret at rest (WebCrypto): tokens, the mail account's password, sign-in's own settings. No imports, so unit tests load it directly.                                                   |
| `api/src/auth/siteSealer.ts`        | The same with the site's own secret, for one purpose.                                                                                                                                                         |
| `api/src/auth/http.ts`              | Cookies (names, attributes, clearing), the return-path rule, the cross-site request check. No imports, unit-tested.                                                                                           |
| `api/src/schemas/session.ts`        | The `sessions` table.                                                                                                                                                                                         |
| `api/src/schemas/signIn.ts`         | The `sign_in_settings` table: the settings the site set up itself, one row.                                                                                                                                   |
| `api/src/server/signIn.ts`          | `/auth/login`, `/auth/callback` (GET), `/auth/logout` (POST): thin, calls the modules above.                                                                                                                  |
| `api/src/routes/session/router.ts`  | `session.get`: who you are (name, email, roles) or nothing. Public.                                                                                                                                           |
| `api/src/routes/account/router.ts`  | `account.*`: your profile and email, through `AccountProvider`, with the session's token and the session's user id (never one from input).                                                                    |
| `api/src/server/calls.ts`           | Rejects cross-site requests; gives the context a session loader.                                                                                                                                              |
| `api/src/config/trpc.ts`            | `secureProcedure` / `adminProcedure` / `accountProcedure` read the session (once per request, only when used).                                                                                                |

Static files are served without the server (`docs/hosting.md`, "The Worker"), so none of this runs for them.

### Signing in

1. `GET /auth/login?returnTo=…`: makes `state` and a PKCE verifier, keeps them and the return path
   in a short-lived cookie (`__Host-signin-<state>`, Lax: it must survive the trip back from the provider),
   and sends you to the provider. The return path is resolved against our origin and refused unless
   it stays on it (`new URL(r, origin).origin === origin`); a pattern check was bypassable with a
   tab (`/\t/evil.com`).
2. `GET /auth/callback`: checks `state` against the cookie (also blocks login CSRF), handles the
   provider's `error=`, exchanges the code with the client secret (`ClientSecretBasic`, explicitly:
   the library otherwise posts it), validates the ID token, reads your roles and profile from user
   info (`expectedSubject` = the ID token's `sub`), creates a session with a new random id, and
   sends you back to the return path (checked again).

Scopes: `openid profile email offline_access`, plus the adapter's. Zitadel's: the project audience,
the Zitadel API audience (`urn:zitadel:iam:org:project:id:zitadel:aud`, needed for the account API)
and `urn:zitadel:iam:org:projects:roles`. With the project named, Zitadel gives its roles in user
info whether or not the project asserts them (its user info code, `prepareRoles`).

### Sessions

- Cookie value: 32 random bytes. The table stores only its SHA-256, so a copy of the database holds
  no usable cookie.
- `sessions`: id hash, `subject` (the provider's user id), `provider_session_id` (for back-channel
  logout later), name, email, roles, `auth_time`, sealed access / refresh / ID tokens, access token
  expiry, refresh lease, last re-check, created, expires.
- Lifetime: 30 days from sign-in, fixed (the cookie's `Max-Age` is set once, so reads never write).
  It also ends when the provider refuses a refresh (Zitadel's refresh token is idle after 30 days
  by default). The provider's refresh lifetime matches it ("Zitadel"). A session that ends costs a
  quick trip through the provider, with no password while the provider's own session lasts.
- Expired rows are swept at sign-in.

### Cookies

- `__Host-Http-session`: HttpOnly, Secure, `SameSite=Lax`, `Path=/`, no Domain. Lax, so someone
  signed in who follows another site's link to ours is sent as signed in, and gets the app, not a
  page drawn for signed-out visitors (docs/sites.md, "Its server"). Writes stay guarded: another site's POSTs
  and fetches go without it, and GETs change nothing ("Forged requests").
- `__Host-signin-<state>`: the same, 10 minutes (Lax: it must come back with the provider's
  redirect). One per sign-in under way, so sign-ins in two tabs don't undo each other.
- Clearing either repeats `Secure; Path=/`, or the browser ignores it.
- Dev over `http://localhost` (Safari refuses Secure cookies there): `sitefreq-session` /
  `sitefreq-signin-<state>` without Secure, chosen by a setting in `.dev.vars`
  (`DEV_INSECURE_COOKIES`), never by the request. Every app on localhost shares cookies, so two
  sites in dev in one browser share them: a session from one reads as signed out at the other, and
  signing in at one signs you out of the other (an accepted limit; Playwright's checks each get
  their own browser). Live only reads and writes the prefixed names.

### Tokens at rest

Sealed with AES-GCM. The key comes from `SESSION_SECRET` (32 random bytes) through HKDF, one key per
purpose. Each value gets a fresh 96-bit IV and is bound to its row (additional data: the session's
id hash, `subject` and the column), so a sealed token copied to another row won't open. Format
`v1.<iv>.<ciphertext>`. `SESSION_SECRET_PREVIOUS` is accepted for opening only, to rotate the key;
rotating without it signs everyone out. The mail account's password is sealed the same way, bound to
its server and user name (docs/hosting.md, "Email"), and isn't sealed again by a rotation: type it
again on the Email page before `SESSION_SECRET_PREVIOUS` is taken away. Sign-in's settings that the
site set up itself aren't sealed again either: once the previous secret is taken away, the next Log
in press sets sign-in up again, which needs `ZITADEL_SERVICE_TOKEN` and `ADMIN_EMAIL` as the first
setup did (the owner already admin in Zitadel is found, not given it twice), and sessions can't
refresh until then ("Zitadel"). Nor is the site's key to its host (docs/hosting.md, "The site's key
to its host"): paste it again on the Hosting page before the previous secret is taken away.
(Zitadel's own login app signs its cookies the same way: HKDF per purpose, versioned.)

### Refreshing

Written for the strictest case, which is Zitadel's: refresh tokens are single-use with no grace
(issues #9631, #7321), and a refresh ends the old access token at once (#9331). So:

- Refresh when under a minute of the access token remains, and only one request at a time: claim a
  lease (`UPDATE … SET refresh_lease = mine WHERE … AND lease is free or stale`, one row changed =
  ours). Lease 30 s; the request to the provider times out at 10 s.
- Run the refresh and the write inside `waitUntil` (awaited), so a closed tab doesn't lose a used
  refresh token. Write only `WHERE refresh_lease = mine`.
- `invalid_grant`: re-read the row; if the refresh token is unchanged, end the session. Network or
  5xx: release the lease and keep the session.
- Other requests carry on with the cached identity. Account calls, which need a live token, wait
  briefly for the lease and re-read, or answer "try again".

### Re-checking with the provider

For every call that needs sign-in (not `session.get`), at most every 10 minutes: user info with
the access token. Success
updates roles, name and email; a 401 ends the session. If the provider can't be reached, keep the
cached identity, but refuse every call that needs sign-in once the last good check is over an
hour old, asking the person to try again (docs/errors.md, "On the server"). (Refreshing
alone wouldn't notice with Zitadel: an ended Zitadel session still lets refreshes through, as
issue #12637 reports.)

### Signing out

`POST /auth/logout`: delete the row, clear the cookie, revoke the refresh token (in `waitUntil`;
Zitadel then revokes its access token too), answer 303 to the provider's end-session with the newest
ID token as `id_token_hint` (or just `client_id` if it's missing) and our home page as the return.
Our session ends before leaving, so nothing needs checking on the way back. `Cache-Control:
no-store` on every `/auth/*` response.

### Forged requests

In `calls.ts` and the logout handler: accept only `Sec-Fetch-Site: same-origin`; without that
header, require `Origin` in the allowed list (`APP_ORIGINS`); a missing or `null` Origin is
refused. That check is what stops another site's form, which a browser sends without asking. `/trpc`
POSTs are `application/json`, or a form (`multipart/form-data`) for a call that carries a picture,
refused by its stated size before it's read. tRPC queries are GETs and change nothing. `Cache-Control: no-store` on
session-dependent tRPC responses.

### Recent sign-in for sensitive changes

`auth_time` is kept per session. Changing the email requires it within 10 minutes; otherwise the
client sends you through `/auth/login?recent=1&returnTo=/account` first, which asks the provider
for proof from the last minute (`max_age=60`), leaving time to make the change. The same check guards
any later sensitive change (see "Adding account features").

A sign-in made while signed in must not leave the earlier session behind: `/auth/login` reads it
and passes its id on in the sign-in cookie for the callback to end.

### Logging

Sign-in success and failure (`subject`, reason), sign-out, a refresh that ends a session, failed
re-checks, refused cross-site requests (with `Sec-Fetch-Site` and `Origin`). Never tokens, the
cookie, `code`, the verifier, or request bodies.

## Client

- `services/session.ts`, a plain module like `services/toast.ts`:
  `whenSignInKnown()` (one `session.get`, asked once more a second later if its connection dropped,
  and again by the next page that needs it after one that failed; it never rejects, and says
  whether the server answered: pages that need sign-in go home with a message rather than to sign
  in when it didn't), reactive `signedIn`, `hasRole()`, `signIn(returnTo)` (a full page load to
  `/auth/login`), `signInInPlaceOfPage(returnTo)` (the router's, below), `signOut()` (a form
  POST). A tRPC `UNAUTHORIZED` marks you signed out.
- The router check: pages with `meta.signIn`, a site's as well as the platform's, wait for
  `whenSignInKnown()`, then send you to sign in, or to `/no-access` without `meta.role`. A
  link in a menu grants nothing: the check and the server decide, for direct visits too. Sent
  from the tab's first page, sign-in takes that page's place in the tab's history, as a server's
  redirect would: Back from sign-in goes to the page before, not to one never drawn (the browser
  would show it as it was left, "Loading…"). From a link, Back comes to the page it was on.
- Account composables call `account.*`. No tokens, axios or provider URLs in the client.
- tRPC uses a relative `/trpc`; Vite proxies `/trpc` and `/auth/` to the site's Worker with
  `changeOrigin: false` (the shorthand rewrites Host, which breaks the origin check and the
  callback address on 5173).
- The component preview has stand-ins for `services/session.ts` and the router, so the router
  check never runs there.

## Zitadel (the current provider)

- A site has one instance, its address `OIDC_ISSUER`, with a project per environment (prod, dev).
  A project's id is `ZITADEL_PROJECT_ID`, and its Web app's client id and secret are
  `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET`, set one of two ways:
    - **By hand**, as Somefreq's are: prod's ids in the site's `wrangler.toml` and its secret in
      Cloudflare, dev's in its development settings (`docs/hosting.md`, "Settings"). Somefreq's
      instance and projects are in its repo's README (`fallenfreq/somefreq`).
    - **By the site itself**, for a site made by the Deploy button (T-350). In Zitadel's console, in
      the organisation their own account is in, the owner makes a project for the site and a service
      account, gives it Project Owner Global on the project (the project role the console offers)
      and no organisation role, and makes its personal access token, `ZITADEL_SERVICE_TOKEN`; their
      own email is `ADMIN_EMAIL`. The role reaches only the site's own sign-in and can't read the
      organisation's accounts, so the token can't change the owner's (T-163, its decisions: signing
      in). The first Log in press, and each one while the site's addresses aren't the app's, sets
      sign-in up before going on to Zitadel: it finds the one project the token can see and its
      organisation; adds the `admin` role; and makes a Web app named `Sitefreq` (below), keeping its
      secret at once, as Zitadel gives it only then. The project's and app's ids, the organisation's
      and the app's secret are kept as one group, sealed in D1 ("Tokens at rest"). Each step reads
      what Zitadel has and makes only what's missing, so a press stopped anywhere is carried on by
      the next; what's stored is used as it is. A group that's lost or won't open gets the same app
      a new secret. When the site's addresses change, the next press brings the app's into line.
      Problems (a missing setting, not one project, a refused token) are answered with their fix,
      never a setting's value. The token stays, for new addresses, a new secret and the owner's
      admin.
    - **The owner made admin at their sign-in.** The first sign-in, before its session is made, by
      an account in the project's organisation with `ADMIN_EMAIL` verified (letter case ignored) is
      given `admin`, and its session has it at once, as Zitadel's user info can take a moment to
      show a new grant. Verified, as anyone can register an account with the owner's address but
      can't verify it; in the organisation, as another organisation's admin can make an account
      with any address, already verified (the account's organisation is asked for with the scope
      `urn:zitadel:iam:user:resourceowner`). Given once, recorded in the group: taking it away in
      Zitadel's console later sticks, and admins after the first are given there. If giving it
      fails, the sign-in finishes without it, the cause in the log, and the owner's next sign-in
      tries again. An owner who signs in with another account isn't told why they aren't admin: the
      site can't tell them from any visitor.
- test-site's dev server signs in through Somefreq's dev project: its ids in
  `test-site/wrangler.toml`'s `[env.dev.vars]`, its secrets in `test-site/.dev.vars.dev`.
- Per project (prod, dev): a Web app, code flow, Basic client secret, Authorization Code + Refresh
  Token grants. Redirect: `/auth/callback` at each address the site is served from (dev:
  development mode on, for `http://localhost`; the dev project's include test-site's 8790).
  Post-logout: `/` at each of them (Zitadel won't end its session for an address the app doesn't
  list).
- Limits of setting up by the site itself. The owner's account given another role on the project by
  hand before their first sign-in signs in without `admin`, the refusal in the log, as Zitadel
  refuses a second grant: remove it, and sign in again. Each of these fails with "Signing in isn't
  working right now." and its cause in the log: the project or app deleted, or the app's secret
  renewed, in Zitadel's console after setup. To set up again, clear the stored
  group (`wrangler d1 execute <database> --remote --command "DELETE FROM sign_in_settings"`) and
  press Log in. `ADMIN_EMAIL` is read until the owner is made admin: changed after that, it gives
  nothing until the group is lost, cleared or won't open, when the next sign-in by its account gives
  it `admin`. A copy on `http://localhost` can't sign in through the app setup makes, which
  isn't in development mode: a local copy uses settings set by hand, as test-site's does, and two
  copies setting up with one token would share the app and renew each other's secret. If the group is
  lost while people are signed in, their sessions can't refresh until the next Log in press: they
  are treated as the provider being unreachable ("Re-checking with the provider").
- The instance's token lifetimes (its OIDC settings): access and ID tokens 12 hours, refresh
  tokens 30 days in all and 30 days idle, as long as a session.

## Settings

- Vars: `OIDC_ISSUER`, `OIDC_CLIENT_ID` (Zitadel's Web app), `APP_ORIGINS` (the site's own
  addresses, comma-separated: "Forged requests"; given by the site's deploy, read from its host,
  unless the site names them: docs/hosting.md, "The Worker"); the adapter's own:
  `ZITADEL_PROJECT_ID`.
- Secrets: `OIDC_CLIENT_SECRET` (the Web app's), `SESSION_SECRET` (32 random bytes, made by the
  site's deploy when the site has none, and never again), optionally `SESSION_SECRET_PREVIOUS`.
- For a site that sets sign-in up itself ("Zitadel"), in place of `OIDC_CLIENT_ID`,
  `OIDC_CLIENT_SECRET` and `ZITADEL_PROJECT_ID`: `ZITADEL_SERVICE_TOKEN` (the service account's
  personal access token) and `ADMIN_EMAIL` (the owner's), both secrets. If the host's settings name
  any of those three, they are sign-in's settings, all three needed, and nothing is set up or stored
  (docs/hosting.md, "Settings").
- Dev only: `DEV_INSECURE_COOKIES`, as Safari won't keep a Secure cookie over
  `http://localhost`.
- No longer read: `ZITADEL_INTROSPECTION_ENDPOINT`, and `ZITADEL_CLIENT_ID` /
  `ZITADEL_CLIENT_SECRET` (the API app's, which an older version of the app reads).

The origins and the cookie setting are checked at once, on every request that reads them (each
tRPC call), so a wrong `APP_ORIGINS` breaks the whole API. The provider's settings and the
sealing secret are checked when first used, so a missing secret breaks signing in and email, not the whole
API. A preview deployment signs in only where its address is registered with the provider, as a
site's staging copy is (docs/hosting.md, "Staging").

## Adding account features

The server holds your token, so more of the provider's self-service can become our own UI, the way
the email change works: one method on `AccountProvider`, Zitadel's implementation of it in
`providers/zitadel.ts`, one `account.*` procedure, one UI. The rules:

- Your user id always comes from the session, never from input.
- Only what the provider lets a user do to themselves. Managing other users is a different
  permission model (a least-privilege service account), designed separately.
- Sensitive changes (email, password, authenticators) require a recent sign-in.
- With Zitadel, its v2 user API, except where v1 does what v2 can't (the profile: v2 can't clear
  a field).
- A change sends only the fields changed (`docs/database.md`, "A write sends only what changed"):
  a form open from before mustn't put back what was changed elsewhere since. v1 takes the whole
  profile, so the server sends the rest as stored now, a language with any extensions it has. Two
  saves at the same moment can still undo each other: v1 checks no version.
- Passkeys and security keys are tied to the domain you sign in on, which is Zitadel's. Registered
  from our site they wouldn't work at Zitadel's login, so they stay on Zitadel's page (unless
  Zitadel ever runs on our domain).

Likely next: password change, authenticator app (TOTP), phone number. Each one confirmed against
Zitadel's API when it's built.

## Tests

Unit (`api/test`): the return-path rule (tab, CR, `/\`, `%5C`, `https:evil`), cookie headers
including clearing, sealing round trips and refusing a token moved between rows. Layout checks:
signed out is the real `session.get` (null); fake it only where the signed-in UI matters.

## Decided against

- Tokens in browser storage, shared across tabs: a long-lived refresh token readable by any script.
- Allowing Zitadel to be framed: loosens its protections instance-wide, and Safari still blocks it.
- Zitadel on our own domain: not on the free plan.
- Linking to Zitadel's own account page instead of editing here (option A): smaller, but you want
  the account features in the site.
- A service account for account changes: an org-wide write role in a secret; your own token is
  least privilege.
- Auth.js (what Zitadel's examples use): in maintenance since Sept 2025. Its cookie-only sessions
  can't be ended server-side, race on refresh, and the examples hand the access token to the
  browser. Better Auth brings its own user model; more than we need.
- Checking sessions in front of every static file (Workers' `run_worker_first`): a server request
  for every file.
- A required custom header on tRPC calls: with the same-origin check, JSON-only posts, a Lax
  cookie (not sent on another site's POST or fetch) and read-only GETs it adds nothing here.
- A runtime provider switch or plugin system: one import is enough until a second provider exists.
- A language list of our own on the account page: it uses Zitadel's.

## Later

- Back-channel logout (the provider tells us when its session ends; `provider_session_id` is stored
  for it).
- Account features as capabilities, so the account page shows only what the provider supports;
  added when a second provider needs it.
- A Cloudflare rate limit on `/auth/*`; a per-session limit on email resends.

## References

RFC 10017 / BCP 212 (OAuth 2.0 for Browser-Based Apps), RFC 9700 (OAuth 2.0 Security BCP), OWASP
Session Management and CSRF cheat sheets, Zitadel: "Increase your SPA security with Cloudflare
Workers", self-service, OIDC endpoints, back-channel logout; Zitadel issues #9331, #9631, #7321
and #12637; `zitadel/example-auth-nextjs`, `example-auth-hono`; Zitadel's login app (`apps/login`).
