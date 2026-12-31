---
id: T-163
name: 'Split, stage 6: setting up a new site'
epic: 'Split: setting up a site'
type: feature
state: unstarted
priority:
created: 2026-12-12
completed:
related:
    [
        T-151,
        T-158,
        T-159,
        T-160,
        T-161,
        T-162,
        T-164,
        T-165,
        T-166,
        T-181,
        T-232,
        T-237,
        T-301,
        T-302,
        T-303,
        T-306,
        T-326,
        T-332,
        T-339,
        T-341,
        T-342,
    ]
---

A placeholder for one stage of the platform split. The stages, in order: the site apart from the platform (T-165, then T-151 to T-158), safe setup and themes (T-159), a release others can install (T-160), Somefreq as an outside site (T-161), updating a site (T-162), setting up a site (T-163); the design system on its own comes later (T-164). When a stage starts, its part of the plan is checked against the code of the day and cut into session-sized tickets, and this one is closed.

Most of this stage needs practice Cloudflare and Zitadel accounts. The plan's provider setup
research and the owner's draft guide are here in full, after its own sections.

Must meet the rule in the root README, "Who it's for": a site owner who doesn't write code sets
up their site. The plan's installer below runs in a terminal with Cloudflare's own tools, so it
needs a way for them.

From T-181 and T-232: the platform's theme releases are installed by first setup, and a newer one when an
admin publishes it from the themes page, not by the plan's install/update step or a migration.

## Email: setup leaves only a switch (owner, 2026-12-31)

Setting up a site doesn't ask about email, and nobody goes to Cloudflare for a key. Setup leaves the
site ready, so an admin only turns email on, on the Email page (T-342 has the calls and what was read about them):

- Adds the `send_email` binding to the site's `wrangler.toml`.
- Gives the site a Cloudflare permission of its own for email alone (Email Sending for its zone, Email
  Routing Addresses for the account), sealed in its database, so the platform does everything else
  itself when the switch is turned on, and again whenever an address changes.
- Where the domain has no DMARC record, adds a gentler one than Cloudflare's own `p=reject`, so mail its
  other services send isn't stopped.

To find out first: how setup makes that permission. Cloudflare's API makes keys by code ("Found when
T-332 was picked up"), but Wrangler's own sign-in has no scope for making them (`wrangler login
--scopes-list`, 4.176), though it has `email_sending:write` and `email_routing:write`. The ways left:

- Setup signs in as an app of Sitefreq's own (Cloudflare's third-party OAuth), asking to make keys;
  whether that's among what an app may ask for isn't documented.
- A "Connect Cloudflare" button on the Email page, by the same app, approved on Cloudflare's own screen.
  Each site has its own address to come back to, and whether an app may have many isn't documented. It
  also covers a site set up before this.

The Logs key (T-332) is needed the same way, so one answer serves both.

## The runtime's date (owner, 2026-12-31)

Setup gives a new site the template's own compatibility date (`compatibility_date` in
`wrangler.toml`), the one the release was checked on. Updates move it on (T-162).

## Found when T-339 went live (2026-12-31)

A site takes Sitefreq's releases by itself (docs/sites.md, "Going live by itself"). On Somefreq each
piece was set by hand; setup should make them all, as the owner wants as much automated as can be:

- `renovate.json` extending Sitefreq's `go-live` preset, and the repo's "Allow auto-merge".
- `main`'s ruleset requiring "checks" and "Ready for live", whose job on Renovate's branch waits for
  the staging build of the same commit ("Workers Builds: <Worker's name>"), and the checks workflow
  that has both.
- Cloudflare's build: deploy command `pnpm cloudflare:deploy`, preview command
  `pnpm cloudflare:preview`, previews on, D1 Edit on the build's key, and the build watch paths.
- Being told of a failed build (T-341; docs/hosting.md, "Failed deployments"), as Somefreq has it:
    - a queue, `<Worker's name>-deployments` (`wrangler queues create`), made before the first
      deploy: `wrangler deploy` refuses a consumer of a queue that isn't there;
    - its event subscription, `build.failed` only, for the Worker (`wrangler queues subscription
create <queue> --source workersBuilds.worker --worker-name <Worker's name> --events
build.failed`); it can be made before the Worker exists (tried 2026-12-31);
    - the consumer at the top of the site's `wrangler.toml` (`[[queues.consumers]]`, that queue). The
      template (test-site) doesn't carry it yet: whether it does, with the name setup picks, as it
      carries the other bindings, is this stage's;
    - Queues: Edit on the build's key, so the deploy can attach the consumer (Cloudflare's own
      "Workers Builds" key has it; a key made by hand needs it).
      Nothing else: no key or setting, as the event names the account, Worker and build.

The owner's open question (2026-12-31): whether a site set up for people who don't write code
should deploy from a GitHub repo through Cloudflare's builds at all. To answer before this stage is
cut.

## Found when T-332 was picked up (2026-12-30)

- A site's read-only Cloudflare key can be made by code: Cloudflare's API makes account API tokens
  (`POST /accounts/{account_id}/tokens`) from the same JSON the dashboard's review step shows. T-332's
  logs key is `{"name": …, "policies": [{"effect": "allow", "permission_groups": [{"id":
"42ef6300d09f4177b9b2ca522c418847"}], "resources": {"com.cloudflare.api.account.<account id>": "*"}}]}`
  (Observability Read; "Workers Observability" is marked legacy). To find out: what setup signs in with
  that may make tokens (wrangler's own sign-in, or a one-time key the owner makes), and T-326's
  permission on the same key.

## Found when stage 2 was checked against the plan (2026-12-26)

- Out of date below: sites are Workers with static assets since T-166, not Pages projects with Direct
  Upload, so the API steps for hosting change.
- Out of date below: "Do not infer fresh installation from an empty theme list" and the "completion
  marker" row. T-181 decided the opposite: no setup record, and no theme on means a new site, set up
  on the first admin visit.
- A new site has no stylesheet until an admin first signs in (T-181's "Accepted limits"), so setting
  up ends with that sign-in.

## To include (2026-12-27)

- A new site's `index.html` says "Loading…" in its `#app` box until the app starts, and that
  the page couldn't load if the app doesn't start (docs/sites.md, "Its page"; T-237), so an owner
  who doesn't write code has both without knowing.

## The template (owner, 2026-12-28)

test-site is the template a new site starts from: every generic piece a site has, and the
platform's checks of each, live there; a site such as Somefreq is the template plus its own
content (Somefreq's map demo, Lilac, its pages and menu). Since T-161 test-site has a site's own
call, table and migration, and an example theme, with the tests every site keeps (its server
starts with its calls joined, its migrations in wrangler's order, its own themes build cleanly);
a site runs the same tests on its own content each time it takes a release. Deciding what else the
template holds for a new site is part of this stage.

Found 2026-12-28: the template has no commands for a live site (applying migrations, checking the
themes, the logs), which docs/hosting.md, "Setting a site up", and docs/database.md, "Applying a
migration on live", expect a site to have; Somefreq's are one set. Nor do the docs give the steps
for starting a new site from the template.

It has the settings for keeping uploaded pictures and pages drawn ahead of time, and for limiting
browser problem reports, in its `wrangler.toml` (T-302, T-306, T-301; docs/hosting.md,
"Pictures", "Drawings", "Problem reports"), so a new site has them
without its owner knowing. What the template gains later has to reach the sites already made from it
(T-162). Each site on one Cloudflare account needs its own number for the problem reports' limiter
(`namespace_id`; docs/hosting.md, "Problem reports"): setting up picks one.

R2, for more room than KV's 1 GB, comes with this setup, as connecting it needs a deploy (T-302's
plan, part 3; a mock is the "Picture storage" artboard of T-302's design). Decided (owner,
2026-12-29): a site that connects R2 keeps pictures and drawings there together, with one bucket
and one setting; what's already in KV stays there and keeps working. The page that offers it is
T-326's.

From T-303: test-site's About was a code page, for the checks (a page of the site's own that needs
no database); it's now `/examples/code-page`, with `/about` sent on to it. Whether the template
starts with an About page made in the editor, among its starting pages, is this stage's.

## The plan's part

As the owner's plan (9 November 2026) has it, written against the code of 13 October; the experiments and probes it cites are kept by the owner outside the repo, in `~/cfp-stack-parked/platform-split-handover/x/`.

### Provider setup

The provider setup plan records the official APIs, authentication,
permissions and platform settings; the owner guide contains the user steps.
Use one local installer with browser authorisation, Wrangler for Cloudflare and a registered
Native/Device Code app for Zitadel. Users supply both accounts/instances; we host neither.
The installed CMS receives its own runtime credentials, not provisioning access. Initial admin
ownership comes from the confirmed signed-in human, not the first public visitor.

This is an official-document-based plan, not a tested installer. Practice accounts are needed to
verify permissions, provisioning, interruption/retry, lost responses/secrets, admin/non-admin
behaviour and ordinary login after setup access ends. Research is sufficient at this stage;
implementation and live verification are outside the current planning task.

#### Local installer transport

**Selected research-based approach, 9 November 2026:** use Wrangler's Node
`getPlatformProxy()` API with a remote D1 binding, then call `env.DB.batch()` once per new theme.
This connects the existing import design to the real database before the site's first deployment.
It is a proposed use of documented development tooling for an administrative setup task, not a
Cloudflare-certified installer or a live-tested integration.

1. After the existing Wrangler sign-in, select the recorded account/database and apply required
   migrations. Generate an installer-only Wrangler configuration using those exact IDs and a
   D1 binding named `DB` with `remote: true`. Keep normal local-development configuration unchanged.
2. Open `getPlatformProxy({ configPath, remoteBindings: true })` against that explicit file.
   Check the configuration identifies the selected database and enables remote access before
   writing; never fall back to a local simulated database or infer the target by name alone.
3. Pass the resulting `env.DB` to the shared theme importer. Validate, skip installed IDs and
   submit each complete new theme as one batch, as specified above. Do not serialize values into
   hand-built SQL or split the import into separate committed requests.
4. Only proceed to starter activation/deployment when the required imports succeed. An update
   imports new IDs inactive and never reapplies starter choices.
5. Close the proxy with `dispose()` in `finally`. No separately deployed setup Worker, public
   import endpoint or additional manually created credential is part of this plan.

**Simple failure behaviour:** stop at the first error and report the database, theme ID and
failed step without secrets. A lost response means “outcome unknown”; do not automatically
resubmit, delete rows, reset the database or switch transports. On an owner-initiated rerun,
read by theme ID and retain the existing plain-INSERT uniqueness protection. Earlier successfully
imported themes stay installed. If state cannot be read or a legacy partial theme is suspected,
stop for inspection. This adds no retry queue, repair engine or automatic rollback workflow.

**Documentation and limits:** Wrangler documents Node binding proxies, remote-binding enablement
and disposal; Cloudflare documents remote D1 support and transactional `batch()`. These support
this choice, but the proxy documentation warns of differences from production bindings. Pin and
verify the Wrangler version, OAuth permissions/remote session, actual remote writes and rollback,
full-theme limits and lost-response behaviour with a practice database before release. No remote
call was made in this research. Starter initialisation uses the one-time transaction described above.

[Wrangler API](https://developers.cloudflare.com/workers/wrangler/api/),
[remote bindings](https://developers.cloudflare.com/workers/local-development/#remote-bindings),
[supported bindings](https://developers.cloudflare.com/workers/local-development/bindings-per-env/),
[D1 batch contract](https://developers.cloudflare.com/d1/worker-api/d1-database/).

The REST query API accepts batches, but the inspected reference does not establish the required
rollback contract. It is not a fallback. Separate CLI calls likewise do not constitute one import
transaction. Full import/render equivalence and this remote transport remain untested.

Future checks: fresh installation, repeat import, interruption, conflicting IDs and a populated site
with edited themes/widths. A new theme stays inactive; existing theme contents/order stay
unchanged. No production database or credentials. Schema migration safety remains required;
automatic theme-content migration does not.

### Provider setup (the plan's research)

Research checked 1 November 2026; consistency and UpdateProject permission reviewed 9 November 2026.
Documentation review only; the installer and end-to-end provider tests are not implemented.

#### Agreed scope

The objective is the fewest owner actions after obtaining Cloudflare and Zitadel accounts.
Use two small provider adapters: Cloudflare for hosting/database/deployment, Zitadel for identity
setup. Keep provider-specific calls and authorisation inside those adapters. The existing
Zitadel runtime auth adapter remains responsible for normal sign-in. No provider marketplace,
generic plugin framework, central fleet manager or extra identity system.

Use provider-issued access tokens obtained through browser sign-in. Users do not manually create
temporary service accounts or copy administrator API tokens for the planned flow. The main
platform plan owns scope and future dependencies; this note owns the
provider sequence and its verification limits.

#### Fact-check

| Question                                                                 | Verified finding                                                                                                                                                                                             | Consequence for this plan                                                                                          |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Can Cloudflare ask the user to sign in and approve access?               | Yes. Wrangler has OAuth browser login. Its device flow works without a local callback server. \[1,2]                                                                                                         | For a local installer, reuse the official login and deployment commands; no copied API token by default.           |
| Can our own setup interface offer Connect Cloudflare?                    | Yes. Official third-party OAuth supports code flow with PKCE for public clients and a consent screen with account selection. Publisher registration/domain verification is our work, not each user's. \[3,4] | Background research only. The MVP uses local setup with Wrangler; do not implement a second interface.             |
| Does this prove exact minimal Cloudflare permissions?                    | No. Wrangler permits scope selection, but its OAuth flow does not support granular resource authorisation. \[1,5]                                                                                            | Verify the pinned version's available scopes and complete Pages/D1 operations. Do not claim a per-site-only grant. |
| Must Zitadel management always use a service account?                    | No. Its service-account guide describes that route; its role guide also documents management calls as a human administrator with the API audience scope. \[6,7]                                              | Use delegated administrator sign-in for the planned setup.                                                         |
| Can a new installer sign into any Zitadel instance without registration? | Not established. Official device authorisation starts by creating a Native/Device Code app and copying its client ID. \[8]                                                                                   | One initial app registration in that instance is the documented prerequisite for this flow.                        |
| Does dynamic registration remove that prerequisite automatically?        | It exists, but is disabled by default. Token mode needs existing authority; open mode requires an instance security-setting change. \[9]                                                                     | Do not promise zero-setup Connect Zitadel or enable open registration merely to simplify installation.             |

Cloudflare's third-party OAuth client rules do not offer device grant; Wrangler's own device
login does. These are different clients, not interchangeable capabilities. \[2,3]

#### Authentication for the planned local installer

Users supply their own Cloudflare account and Zitadel instance; we host neither. Wrangler handles
Cloudflare OAuth and deployment using its normal credential handling. Do not read unrelated
applications’ login state or revoke the owner's unrelated tooling.

Zitadel setup accepts the issuer and registered Native/Device Code client ID, then requests
`openid`, `urn:zitadel:iam:org:project:id:zitadel:aud` and only needed identity scopes. Validate the
signed-in identity, offer accessible projects and confirm the target and initial administrator.
Reuse the project created for first registration; no second project or copied user ID is required.
The token has the human's existing rights. No universal unregistered client ID is assumed.

Keep existing same-origin server sessions. Setup tokens must not be deployed into the CMS.
Use normal expiry/revocation, without a manual create/delete-credential ritual. The API sequence
below is inferred from documented mechanisms; device-token management access still needs a live
test on the supported Zitadel version. The installed site is independent of the local setup tool.

#### Adapter responsibilities and permissions

Cloudflare: authenticate; discover/select account; create or resume one Pages project and D1;
configure bindings/secrets; migrate and deploy. Product operations need Pages edit and D1 write;
exact OAuth scopes, account discovery and deployment-tool interoperability require a real test.

Zitadel: authenticate administrator; discover/select organisation/project; create Web app;
configure role claims; define `admin`; assign it to the verified human. The manual prerequisite
creates/selects the project; the installer does not need to create another.
App changes need `project.app.write`; project-setting changes need `project.write`; role creation
needs `project.role.write`;
role assignment needs `user.grant.write`. Existing project administration can use PROJECT_OWNER;
manual project creation needs corresponding organisation authority. \[10,13] API audience is not a narrow
consent permission list: the token carries the user's existing administrative authority. Keep
that access confined to setup. Never change shared instance policies or token lifetimes.

Pages remains viable; Direct Upload cannot later convert to native Pages Git integration, though
owner-controlled CI can upload. The Workers-only Deploy button does not itself configure Zitadel.
Use Pages Direct Upload for this planned flow; no Git-provider integration is required. \[11]

#### Automated API sequence and platform mapping

Use Cloudflare's API base `https://api.cloudflare.com/client/v4` and the owner's Zitadel issuer.
Provider calls use `Authorization: Bearer <access token>`. Zitadel v2 calls use JSON and
`Connect-Protocol-Version: 1`. Use provider schemas when implementing; this is a call sequence,
not tested request payloads. \[10,12–15]

| Order | Adapter action                                        | Official operation / result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Authorise Cloudflare and select an accessible account | Wrangler OAuth; `GET /accounts` for account discovery. Do not ask the owner to copy an account ID.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2     | Authorise the Zitadel administrator                   | Discover endpoints from the issuer's `/.well-known/openid-configuration`; run Device Code approval/token polling with the registered client ID and API audience scope. Validate the identity and obtain its user ID from OIDC.                                                                                                                                                                                                                                                                                                                     |
| 3     | Select the site's existing Zitadel project            | `POST /zitadel.project.v2.ProjectService/ListProjects`; retain project and organisation IDs. Reuse the project created during first registration.                                                                                                                                                                                                                                                                                                                                                                                                  |
| 4     | Create hosting and database                           | `POST /accounts/{account_id}/pages/projects` (Direct Upload) and `POST /accounts/{account_id}/d1/database`; retain returned project/subdomain and database ID. Use the returned production address for the following steps.                                                                                                                                                                                                                                                                                                                        |
| 5     | Create the site's sign-in app                         | `POST /zitadel.application.v2.ApplicationService/CreateApplication`; Web OIDC, Code + Refresh Token grants, client-secret Basic authentication, exact `<origin>/auth/callback` and `<origin>/` logout address, production development mode off. Capture the site's client ID/secret.                                                                                                                                                                                                                                                               |
| 6     | Configure roles and the initial admin                 | `POST /zitadel.project.v2.ProjectService/UpdateProject` to enable project role assertion; `...ProjectService/AddProjectRole` for `admin`; `POST /zitadel.authorization.v2.AuthorizationService/CreateAuthorization` for the confirmed user's ID, project, organisation and `admin` role. Read current state first; change only the required role-assertion setting and site admin grant. Project roles/settings apply to the selected project, not just the new app; confirm it is intended for this site. Preserve unrelated settings and grants. |
| 7     | Configure the platform                                | `PATCH /accounts/{account_id}/pages/projects/{project_name}` for production database binding and environment settings/secrets. Mapping below. Do not give previews production database/secrets.                                                                                                                                                                                                                                                                                                                                                    |
| 8     | Initialise and deploy                                 | Apply the platform's migrations with the existing migration history, import themes via the local remote-binding path in the main plan, apply starter selection once, then use Wrangler Pages deploy for assets and Functions. Its underlying operation is `POST /accounts/{account_id}/pages/projects/{project_name}/deployments`; do not reimplement its asset upload pipeline.                                                                                                                                                                   |

| Platform setting              | Source                                                                 |
| ----------------------------- | ---------------------------------------------------------------------- |
| `DB` binding                  | Returned Cloudflare D1 database ID                                     |
| `OIDC_ISSUER`                 | Validated owner-supplied Zitadel issuer                                |
| `OIDC_CLIENT_ID`              | Newly created site's Web application client ID                         |
| `ZITADEL_PROJECT_ID`          | Selected project ID                                                    |
| `APP_ORIGINS`                 | Actual production site origin                                          |
| `OIDC_CLIENT_SECRET` (secret) | Site's Web application secret, saved directly to Cloudflare            |
| `SESSION_SECRET` (secret)     | Generate 32 random bytes, encoded as required by existing runtime auth |

Keep the platform's existing server-side OIDC/session flow and project-role scopes. Installer
access tokens are not runtime configuration. The setup Native app and the site's Web app have
separate purposes. No manually copied user IDs, callback URLs, database IDs or generated secrets.

#### Resume without routine cleanup

**Owner experience:** rerun setup from the same site folder; sign in again only if required.
The tool checks completed steps and continues. Normal interruption must not require deleting
rows/resources, copying secrets or resetting an existing site. This is an acceptance requirement,
not a claim that recovery has been tested.

Keep one small, atomically saved setup record in that folder: selected account/issuer/project,
intended resource names, returned IDs, pending operation and whether deployment was attempted.
Save intent before each create call and its result before moving on. Allow one setup process per
site. This is local progress data, not a hosted orchestration service. Retain it across failures.
Do not infer fresh installation from an empty theme list or a missing local record.

| Interrupted step         | Planned action on rerun                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in or a read        | Reauthorise if needed and repeat the read.                                                                                                                                                                                                                                                                                                                                                                                         |
| Resource with a saved ID | Read that exact resource in the recorded account/project; reuse it.                                                                                                                                                                                                                                                                                                                                                                |
| Create response lost     | Look up the recorded attempt using Pages project lookup, D1 listing or Zitadel ListApplications. Inspect all relevant result pages and verify account/project, intended identity and available configuration. A display-name match alone is insufficient. Save a uniquely verified result; never blindly create another. If there is no conclusive result, pause for assistance rather than instruct the owner to delete anything. |
| Theme import             | Check the theme ID; preserve installed themes, otherwise use the atomic import.                                                                                                                                                                                                                                                                                                                                                    |
| Starter settings         | Check the database completion marker; activation, widths and marker commit together once.                                                                                                                                                                                                                                                                                                                                          |
| Role/configuration write | Read current state; skip the satisfied step, preserving unrelated grants/settings.                                                                                                                                                                                                                                                                                                                                                 |
| Deployment response lost | Inspect the project's deployments and status before declaring success or publishing again. Never reset data or rotate secrets to resolve this.                                                                                                                                                                                                                                                                                     |

For newly created resources, record collision-resistant generated names where the provider
supports them; Pages retains the owner-selected project name/address. This helps correlate an
attempt but is not a provider idempotency guarantee. Exact matching and read-after-create behaviour
must be verified before promising automatic recovery for every lost create response.

**Secrets:** keep an unacknowledged generated secret in protected, Git-ignored local setup storage
until its Cloudflare write is acknowledged; repeat that same value after a lost write response.
Never log it or put it in the non-secret progress record. Remove the pending copy once confirmed.
Persist the “deployment attempted” state before publishing; normal reruns of an existing site
never regenerate working credentials. A missing Zitadel secret may be regenerated with
GenerateClientSecret only for the verified new site application before any deployment attempt,
then written to Cloudflare. If it might already be in use, pause rather than rotate it. Lost local
setup files or external resource changes are exceptional recovery cases, not routine reruns.

Official APIs provide the reads and secret generation above \[16–18]; the resume rules are our
proposed composition. No automatic retry loop, delete-and-recreate fallback, transport switching
or general repair system. Failed imports leave earlier imports installed. These guarantees do
not imply arbitrary schema migrations can be retried without their release-specific instructions.

#### Deferred verification

Official documentation supports the individual mechanisms; their composition into this setup
flow is not verified. No executable installer or live provisioning test is claimed. Once practice
Cloudflare and Zitadel accounts exist, test this single sequence, necessary
permissions, interrupted-run recovery, owner admin login and non-admin denial. Confirm ordinary
site login still works after setup authorisation ends. Exact OAuth scope selection and supported
Zitadel version/API payloads are implementation checks, not extra owner setup tasks.

**Remaining verification:** pinned Wrangler OAuth scopes and remote-binding imports; supported
Zitadel API payloads and read permissions (including `project.app.read`); resource matching after
lost create responses; protected pending-secret storage; and interruptions at each saved boundary.
Check that rerunning needs no manual cleanup and never alters a working site's credentials or
starter choices. Provider ambiguity remains an explicit limitation; do not hide it behind a
“just rerun” promise. No application implementation or provisioning is authorised by this plan.
The short owner guide describes the intended experience.

#### Official sources

Checked 1 November 2026.

1. [Wrangler login and scope selection](https://developers.cloudflare.com/workers/wrangler/commands/general/).
2. [Wrangler device login](https://developers.cloudflare.com/changelog/post/2026-08-04-wrangler-login-device-flow/).
3. [Cloudflare OAuth client registration and public visibility](https://developers.cloudflare.com/fundamentals/oauth/create-an-oauth-client/).
4. [Cloudflare user consent and account selection](https://developers.cloudflare.com/fundamentals/oauth/authorizing-an-application/).
5. [Wrangler granular-authorisation limit](https://developers.cloudflare.com/workers/authorization/).
6. [Zitadel service-account API guide](https://zitadel.com/docs/guides/integrate/zitadel-apis/access-zitadel-apis).
7. [Management API as a human administrator](https://zitadel.com/docs/guides/integrate/retrieve-user-roles).
8. [Zitadel Native/Device Code registration and approval](https://zitadel.com/docs/guides/integrate/login/oidc/device-authorization).
9. [Zitadel dynamic client registration prerequisites](https://zitadel.com/docs/guides/integrate/dynamic-client-registration).
10. [Administrator roles](https://zitadel.com/docs/guides/manage/console/administrators); [create project](https://zitadel.com/docs/reference/api/project/zitadel.project.v2.ProjectService.CreateProject); [create application](https://zitadel.com/docs/reference/api/application/zitadel.application.v2.ApplicationService.CreateApplication); [add role](https://zitadel.com/docs/reference/api/project/zitadel.project.v2.ProjectService.AddProjectRole); [assign role](https://zitadel.com/docs/reference/api/authorization/zitadel.authorization.v2.AuthorizationService.CreateAuthorization).
11. [Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/); [Deploy button limitations](https://developers.cloudflare.com/workers/platform/deploy-buttons/).

12. [Cloudflare account discovery](https://developers.cloudflare.com/api/resources/accounts/methods/list/); [Pages project/configuration/deployment APIs](https://developers.cloudflare.com/api/resources/pages/); [D1 create](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/create/).
13. [Zitadel project discovery](https://zitadel.com/docs/reference/api/project/zitadel.project.v2.ProjectService.ListProjects); [update project](https://zitadel.com/docs/reference/api/project/zitadel.project.v2.ProjectService.UpdateProject).
14. [OIDC discovery and endpoints](https://zitadel.com/docs/apis/openidoauth/endpoints).
15. Platform mapping checked against this source snapshot's `docs/auth.md`, `api/wrangler.toml` and `api/src/providers/zitadel.ts`; confirm current upstream before implementation.

16. [Read Pages project](https://developers.cloudflare.com/api/resources/pages/subresources/projects/methods/get/); [list deployments](https://developers.cloudflare.com/api/resources/pages/subresources/projects/subresources/deployments/methods/list/).
17. [List D1 databases](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/list/).
18. [List Zitadel applications](https://zitadel.com/docs/reference/api/application/zitadel.application.v2.ApplicationService.ListApplications); [generate client secret](https://zitadel.com/docs/reference/api/application/zitadel.application.v2.ApplicationService.GenerateClientSecret). Recovery operations checked 9 November 2026; not tested end to end.

### Setting up your site (the owner's draft guide)

Draft for the planned local installer. It is not available yet. The flow is based on official
documentation; testing is deferred until practice accounts are available.

#### Before you start

Have your own Cloudflare account and Zitadel instance where you can manage projects, applications
and role assignments. We do not provide or host these accounts.

Start the local setup tool. The installation command will be supplied when it is implemented.

#### Setup

1. **Connect Cloudflare.** Sign in on Cloudflare and approve access. Choose the account for your site.
2. **Connect Zitadel.** Enter your Zitadel address and sign in as its administrator. On a new
   connection, the setup tool will guide you through registering it first (see below).
3. **Choose your site name and confirm your Zitadel project and admin account.** Setup creates and connects the
   hosting, database and sign-in application, installs the starting themes and publishes your site.
4. **Open your site and sign in.** Your confirmed account can edit it.

You should not need to create the database, copy user IDs or edit provider configuration files.
Normal sign-in does not give the installed website permission to manage your provider accounts.

#### First Zitadel connection

The planned local setup uses Zitadel's official device sign-in flow. Once per setup-client
registration in your instance:

1. Open **Projects** in Zitadel and select a project intended for this site, or create one.
2. Under **Applications**, choose **New → Native → Device Code**, then create the app.
3. Copy its **Client ID** into setup alongside your Zitadel address.
4. Follow the sign-in link from setup and approve the displayed request.

The client ID is an identifier, not a password. The installer would use your approved sign-in to
configure the site's separate Web application automatically. This management step still needs
verification; these instructions are not a claim that the complete installer works today.

[Official Zitadel instructions](https://zitadel.com/docs/guides/integrate/login/oidc/device-authorization).

#### If setup is interrupted

The intended recovery is to rerun setup from the same site folder and sign in again if asked.
Keep that folder: setup will use its saved progress to reuse completed work. You should not need
to delete database records, recreate resources or copy secrets. This behaviour still needs testing.
If setup cannot safely identify a provider resource, it will explain the problem and pause for
assistance rather than ask you to reset anything. Losing the setup folder is a separate recovery
case. An interrupted theme import does not replace your existing site or its themes.

#### After setup

Edit page and collection content in the CMS. For this MVP, changing the site-wide title, menu or
custom navigation component requires editing the site code and rebuilding. Platform updates
retain those site-owned choices.

#### Manual platform updates

When you choose to update, change the pinned platform package version, install dependencies,
update the lockfile, check and rebuild your site, apply any supplied migrations/theme imports according to that
release's instructions, and deploy. Nothing updates automatically. Your site code, configuration,
content and edited themes remain yours; new themes arrive inactive and active order is preserved.
The independent-site update path is planned, not yet implemented or verified end to end.

Bundled themes come from the platform package’s `themes/` folder. The install/update step imports
new theme IDs into your site; it leaves already installed themes untouched. Removing a theme
from a later package does not delete your copy. Links between different versions of a theme are
for later; there is no automatic replacement or merging.
