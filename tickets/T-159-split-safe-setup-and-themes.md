---
id: T-159
name: 'Split, stage 2: safe setup and themes'
epic: 'Split: safe setup and themes'
type: feature
state: done
priority:
created: 2026-12-12
completed: 2026-12-15
related: [T-002, T-116, T-123, T-137, T-151, T-158, T-160, T-161, T-162, T-163, T-164, T-165, T-166]
---

A placeholder for one stage of the platform split. The stages, in order: the site apart from the platform (T-165, then T-151 to T-158), safe setup and themes (T-159), a release others can install (T-160), Somefreq as an outside site (T-161), updating a site (T-162), setting up a site (T-163); the design system on its own comes later (T-164). When a stage starts, its part of the plan is checked against the code of the day and cut into session-sized tickets, and this one is closed.

**Cut 2026-12-15** into the tickets of the epic `Split: safe setup and themes`, after checking
the plan and its evidence against the code. Changes from the plan, owner-approved: two themes
that are on can't share a class, but installed ones can, so a new version of a theme (a new ID)
keeps its class and is swapped for the old one; Pink is Somefreq's own theme, not the
platform's; the import is built to run from the site's server or a command, and who starts it
for a site owner is T-163.

The plan's outcome, ownership and limits, which hold for every stage, are kept here too, at the
end.

Seen since the plan, to check when the stage starts:

- The client still names its themes in code (`client/src/constants/theme.ts`: light, dark,
  pink), and the dark mode store switches by those names.
- The seed's portfolio collections (`MENU_COLLECTIONS` in `api/scripts/seed.mjs`) are
  Somefreq's content, not a new site's starting data.
- The plan's counts of themes, tokens and rules are from 13 October; count again.
- The plan's "Require Maps settings only for the map feature" is superseded by T-166: the map
  and its key are Somefreq's, and the platform has no Maps settings.
- The database name and ids become the site's settings in T-166, and the platform's migrations
  start fresh there.
- Tickets that touch it: T-002 (how a theme reaches a site), T-116, T-123, T-137 (seed on
  deploy).

## The plan's part

As the owner's plan (9 November 2026) has it, written against the code of 13 October; the experiments and probes it cites are kept by the owner outside the repo.

### Themes: installed content and activation are separate

A theme is an ordinary installed item. Activation enables its CSS; its class controls where
it applies. Site startup places the chosen base theme class on the document element. The first active theme supplies that base class; later active themes require their own class
on the document or relevant page section. Root is
a position/application choice, not a special theme type. Configured order breaks otherwise
tied rules; CSS layers, specificity and nearer page scopes still take precedence.

The platform package contains a `themes/` folder of bundled theme data. Updating the package
places those files on disk; the site's explicit install/update step imports them into its database.
Reuse the same import logic for bundled and manually supplied themes. Each theme has a unique
ID: import an unseen ID, preserve an installed ID unchanged. A complete theme includes its tokens
and rules; packaging it does not introduce a separate registry or update service.

| Action                                         | MVP behaviour                                                                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Fresh installation                             | Store bundled themes and apply the starter selection once: base first, plus themes needed by shipped controls.   |
| Download a theme / receive a new bundled theme | Store it inactive. The theme-store website remains out of scope.                                                 |
| Repeat delivery of an installed theme ID       | Preserve that installed theme, including edits; do not duplicate it.                                             |
| Activate or reorder                            | Owner chooses membership and position in the active list.                                                        |
| Deactivate                                     | Remove activation; retain the installed theme.                                                                   |
| Update the platform                            | Import new IDs from the package’s `themes/` folder inactive. Preserve installed theme contents and active order. |
| Remove a bundled theme from a later package    | Keep the site’s installed copy.                                                                                  |

Database shape: retain installed themes and their token/rule child tables; store activation
and position separately. Use foreign keys, one activation per theme and unique positions.
Reordering is atomic. Do not duplicate this state with `active` and `is_root` flags on themes.
Require deactivation before deleting a theme, as specified in the activation design. A configured
site retains at least one active theme; select another base before removing the last one.
Exact schema/migration names remain to be agreed under the repository’s CLAUDE.md.

A revised bundled theme delivered as a separate installable item gets a new unique ID. Later,
a separate shared family ID can connect versions of the same theme. That relationship is deferred:
no family-ID field/workflow, version comparison, upgrade offer, automatic replacement or merge is
required for this MVP. Preserve existing metadata without using it to overwrite site-owned themes.
No default repair loop, inheritance graph or second platform-update tracker.
Database migrations handle required database/platform changes;
they are not a mechanism for rewriting site-owned themes. Components ship as code through the
existing registry; no separate component database installer or version framework.

**Feasibility and minimal design checked:** activation model and evidence.
Two repository documents matched in 16 Chromium comparisons using the real renderer; no
exact-selector conflicts were found in the default design. A local data-model probe preserved
customisations, enforced references/order and rolled back a failed reorder. These are bounded
checks, not a production migration or cross-browser proof. Earlier generator probes exposed
name-based token ordering, missing overlay-only utilities and reliance on `isRoot`; a synthetic
platform-rule tie changed in the class-based checks. The later renderer comparisons do not
settle every custom-rule case. Activation storage and token discovery remain unimplemented.

Use the ordered theme IDs in the existing CSS cache signature: the current key ignores order.
CSS/editor token options must use the same enabled selection, without modifying themes. The one-time
Somefreq adoption retains all existing themes and records their appearance-preserving activation
order; it does not reinstall them from the package. Preserve existing theme classes and give the
former root its own class. Fresh starter settings include themes needed by existing controls,
such as dark mode; updates never alter this selection. Keep the theme table's children safe
when retiring `isRoot`. Exact migration/deploy sequencing and token discovery remain to be
implemented and verified. Custom structural rules still need adoption checks; no new theme
framework is justified by the evidence.

#### Bundled theme file

**Proposed format, checked against the existing schema and seed on 2 November 2026:** one JSON
file per theme in the package's `themes/` folder. Filenames are for organisation; `id` determines
identity. This is a data representation of existing fields, not an implemented import API.

| Field             | Meaning / existing source                                                                                                                                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`              | Required unique theme UUID; preserved across sites and repeat imports.                                                                                                                                                                 |
| `name`            | Display name; existing theme-name validation applies.                                                                                                                                                                                  |
| `activationClass` | Required stable class for the planned ordinary-theme model. It scopes CSS; it does not activate the theme. Must be valid and unique within the site.                                                                                   |
| `version`         | Optional existing metadata, default `1.0.0`; retain current validation but never use it to replace an installed ID or discover a family.                                                                                               |
| `tokens`          | Array of `{ name, value, kind }`, matching the seed's TokenSpec and existing token fields. Names are unique within the file.                                                                                                           |
| `rules`           | Array using existing rule inputs: `cssProperty`, `value`, optional `pseudo`, `elementSelector` and `classNames`. Each rule needs an element selector or at least one class name; referenced classes must exist in platform vocabulary. |

Illustrative small theme, not the full starter design or an executed import:

```json
{
	"id": "11111111-1111-4111-8111-111111111111",
	"name": "Example",
	"activationClass": "theme-example",
	"tokens": [
		{ "name": "--sf-radius-2", "value": "0.5rem", "kind": "length" }
	],
	"rules": [
		{
			"classNames": ["sf-field"],
			"cssProperty": "border-radius",
			"value": "var(--sf-radius-2)"
		}
	]
}
```

Token kinds remain `color-triplet`, `length`, `number`, `text` and `shadow-shape`. Empty token or
rule arrays are allowed: the existing Dark and Pink themes contain token overrides and no rules.
This does not introduce an inheritance relationship; normal active-theme CSS composition applies.
Preserve rule-array order when allocating local rule IDs because current rule reads are ID-ordered.

Do not put `isRoot`, enabled state, depth/order, a family ID, database rule IDs, timestamps or
repeated child `themeId` fields in the file. The importer supplies parent IDs, local rule IDs,
junction rows and timestamps. Class vocabulary remains platform compatibility data; collapse
widths and starter activation remain separate site settings. No arbitrary executable theme files.

#### Mapping the current bundled design

| Existing seed data     | Planned bundled file contents                                                                                                                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Root, ID ending `0000` | Keep full ID `01000000-0000-7000-8000-000000000000`, name and version metadata; include ROOT_TOKENS and ROOT_RULES. Assign an ordinary unique activation class during adoption; omit `isRoot`. |
| Dark, ID ending `0001` | Keep full ID `01000000-0000-7000-8000-000000000001` and `theme-dark`; include DARK_TOKEN_OVERRIDES and an empty rules array.                                                                   |
| Pink, ID ending `0002` | Keep full ID `01000000-0000-7000-8000-000000000002` and `theme-pink`; include PINK_TOKEN_OVERRIDES and an empty rules array.                                                                   |

These describe future package files, not permission to overwrite existing site rows. Existing
Somefreq themes are retained during adoption. A fresh site's starter selection is applied once,
separately from importing files; file names/order never choose the root or activation order.

#### Import behaviour and source limitations

For a valid file whose ID is already installed, leave that theme and all its children unchanged.
For a new ID, validate all data and references, then install the complete theme inactive. Reject
an activation-class conflict rather than rename another theme or rewrite saved document classes.
A separately delivered revision therefore needs its own available class as well as a new ID.
The current class derivation uses only the first eight UUID characters; all three fixture IDs
share that prefix. Explicit classes avoid relying on that derivation for the bundled files.

Reuse the current token/rule constraints and schema lengths. Duplicate token names, invalid
selectors/rules, unknown vocabulary or class collisions must fail clearly; don't silently drop
entries. The domain distinguishes trusted seed selectors from user-supplied selectors. A shared
import path must preserve that distinction in caller-controlled validation, never a file-supplied
`trusted` flag. Some seed rules may require the existing trusted path; equivalence has not been
validated across a complete exported bundle. This is not a claim that current CSS validation
makes arbitrary third-party themes safe, nor a theme-store security project.

The current `seed()` wipes themes/vocabulary; `setToken()` upserts; `createTheme()` still enforces
special-root behaviour. Reusing their data/validation does not mean calling this orchestration
unchanged. The single-batch plan and its measured limits are below; separate committed child
inserts are insufficient. No application importer or bundled files have been added.

Source: `api/src/schemas/theme.ts`, `api/src/domain/seed.ts`, `api/src/domain/themes.ts`,
`api/src/domain/themeTokens.ts`, `api/src/domain/classRules.ts`, `api/src/domain/types.ts`.
Future verification must compare a complete exported/imported starter design with the existing
CSS output and confirm same-ID imports preserve edits. This review establishes field mappings,
not a passing round-trip test.

### Safe initialisation and database migration

- Follow the checked theme activation/CSS design above, then migrate existing activation
  without changing page appearance. Do not infer a new theme inheritance/version system.
- Separate initial design installation from the intentional reset seed and Somefreq portfolio
  defaults (`api/src/domain/seed.ts`, `api/scripts/seed.mjs`). Reuse one theme import path for
  bundled themes and future downloads. A complete theme and its rules/tokens are one import;
  never expose a partial import as installed. Preserve existing same-ID items on retry.
- Use the complete-theme transaction plan below. Verify generated SQL and live D1 execution
  limits before release; do not split one theme into separately committed imports.
- Preserve site collapse widths. Treat class vocabulary as platform-owned compatibility data,
  separately from theme contents. Required platform migrations must preserve saved documents.
- Remove reset-seed advice on a version mismatch (`generateCss.ts`); theme version is not a
  platform-installation completion marker. Retain the reset tool as an explicit reset action.
- Make database name/IDs site settings. Require Maps settings only for the map feature
  (`api/src/config/envs.ts`, `api/src/routes/keys/router.ts`), not core API/styles.
- Retain existing migration paths/identities and recorded state; never replay or renumber them.
  Correct stale hosting documentation suggesting migrations are ignored.

**Evidence/limit:** earlier local SQL demonstrated reset-seed deletion cascades and that targeted
ID insertion can preserve a rename; it did not prove safe imports. The snapshot seed contains
3 themes, 137 tokens, 115 vocabulary entries, 469 rules, 695 rule/class links and 3 widths.
**Initialisation on rerun:** after all starter themes are installed, write starter activation,
width defaults and a single initialisation-complete marker in one database transaction. A plain
unique marker INSERT guards the batch; do not ignore a marker conflict and continue writing.
If the marker exists, skip starter settings entirely. If that transaction failed, rerun it after
checking the marker. This marker records first setup, not a platform/theme version or update log.

Existing-site adoption records completion while preserving its existing settings; do not treat
an unmarked populated database as a fresh site. Fresh setup is allowed only for the database
created and recorded by that setup. Exact storage/migration follows repository conventions.
A lost response is resolved by reading the marker. Unknown state pauses setup; it never triggers
a reset. The transaction and adoption behaviour still require implementation tests.

#### Complete-theme import: one transaction

**Selected planning approach:** validate the whole theme, then submit its parent, tokens, rules
and rule/class links as one batch. Reuse the `writeTogether`/`db.batch` pattern in `api/src/db.ts`;
do not call existing per-token/per-rule mutation helpers in a loop because each commits separately.
The plan adds no staging tables, partial-install flags or background import jobs. Live D1
verification must confirm that the complete bundled themes fit this approach.

1. Look up the theme ID. If already installed, return “already installed” without changing its
   metadata, children or activation. Validate a new theme's complete payload and vocabulary
   references before writing. Fetch vocabulary together, not once per rule.
2. Build one batch starting with a plain parent INSERT (no upsert or ignore), then token INSERTs,
   followed by each rule INSERT and its links. Use the existing `newestId` pattern for links
   immediately after each newly inserted rule, inside the same transaction. Preserve rule order.
3. Submit once. Failure rolls back that theme's entire batch. Success installs it inactive.
   Import separate themes independently; fresh-site starter activation happens only after its
   required themes have been installed successfully.
4. After a lost response, read by ID before retrying. A competing same-ID import must fail at the
   unique parent INSERT, so its children cannot be written into an existing theme. Re-read and
   report “already installed” only when that ID exists; an unrelated class conflict stays an error.
   Never use broad conflict suppression or treat another error as success.

This relies on the existing rule that an installed theme is complete. Legacy partial data must
not be silently repaired by this importer. A timeout/disconnect is an uncertain outcome, not
proof that the transaction failed; re-read before reporting or retrying.

**Official behaviour checked 3 November 2026:** D1 `batch()` is transactional; any statement failure
aborts/rolls back the sequence. A batch counts as one query against the per-invocation limit, not
one per statement. Individual statements still have limits of 100 bound parameters and 100,000
SQL bytes; the 2,000,000-byte value/row limit and execution/resource limits also apply.
[Batch semantics](https://developers.cloudflare.com/d1/worker-api/d1-database/),
[D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

| Bundled theme               | Tokens | Rules | Rule/class links | Proposed statements |
| --------------------------- | -----: | ----: | ---------------: | ------------------: |
| Base (currently named Root) |    100 |   469 |              695 |               1,265 |
| Dark                        |     15 |     0 |                0 |                  16 |
| Pink                        |     22 |     0 |                0 |                  23 |

Counts use one parent INSERT, one statement per token/rule/link. The disposable SQL probe used
at most six bindings per statement, 89 SQL bytes per statement and 122 bytes in a bound value.
These measurements concern the proposed SQL shape, not emitted Drizzle SQL or live D1 latency.
The data does not require splitting a theme across separately committed batches to satisfy
per-statement limits. If a future theme exceeds supported execution limits, reject it clearly;
do not silently abandon atomicity.

**Local evidence:** a SQLite transaction probe captured the compiled seed data from the existing
package experiment. It installed all 3 themes/137 tokens/469 rules/695 links, rolled back every
row after an injected late foreign-key failure, and preserved an edited theme on repeat import
and a simulated stale absence check. It used relevant keys/foreign keys, not the full production
migration schema. This is not live concurrency, remote transport or D1 performance proof.

Reproduction: run `python import-batch-probe.py PATH_TO_cfp-proof-api-0.0.1.tgz` with Node available.
Probe and
results are retained in the handover.
The existing proof archive is under `consumer/archives/` in the download.

### The whole plan: outcome, ownership and limits

#### MVP outcome

Someone can create a site using the platform and update the platform without losing content,
settings or installed themes, changing their active theme order, or breaking saved documents.
Somefreq becomes one such site. A release includes usable themes and components.

Supported providers: Cloudflare for hosting/database and Zitadel for identity, using Zitadel Cloud or a reachable HTTPS self-hosted
instance. Users own their accounts, deployment and data. Basic provider signup is acceptable;
automate subsequent setup through one simple setup flow. Operating self-hosted Zitadel is not
part of the installer. Installed sites must not depend on a central bootstrap service.

Keep client and API on one origin/deployment, with one database per site. Keep Pages during
extraction and use Pages Direct Upload for the planned installer. No Workers migration is planned.

#### Ownership and release boundaries

- Platform: editor/rendering, standard components, CMS/account routes and guards, API/auth/styles
  handlers, CSS engine, startup and database migrations.
- Site: branding, navigation, content, installed themes, activation/order, optional custom code
  and deployment settings. No copied or edited platform internals.
- One coordinated, exactly pinned platform release and a site lockfile. Package count and
  internal build layout are implementation details, not new architecture requirements.
- Updates/deployments use the owner's provider/build workflow. The CMS does not need broad
  deployment credentials or an in-app updater. Preserve the auth boundary in docs/auth.md.
- Strict TypeScript and existing additional compiler flags remain required, including
  `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `isolatedModules`. Do not add
  casts, `any` or suppressions to hide our type errors. Separate third-party declaration issues
  from our public contract; valid and invalid consumer usage must be checked before release.

#### Future dependencies

For a later implementation, the dependency order is: site separation → safe initialisation and
themes → consumable release → independent-site verification → update verification → complete
provider setup verification. This records dependencies; it is not an instruction to begin coding.
The remaining work has three different statuses:

| Status                                             | Outstanding work                                                                                                                                                                            |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Confirmed release blocker                          | The experimental package’s strict public declaration check fails; fix and verify that boundary before release.                                                                              |
| Planning details still to resolve without accounts | Confirm provider-specific identity matching and uncertain-create semantics for the bounded resume plan; do not claim every lost response can be resolved automatically. See provider setup. |
| Implementation and acceptance work                 | Shared startup/registry/package exports, full theme round-trip and adoption, independent-site installation and manual updates. The examples and local probes do not implement these.        |
| Live verification requiring practice accounts      | Actual permissions and delegated Zitadel management access, Wrangler remote-binding import/rollback and D1 limits/concurrency, provisioning/recovery, admin and ordinary user login.        |

No new feature is needed to address these items. Existing proof scripts and original reports
remain in the bundle for traceability; their dated instructions do not override this plan.

#### Explicitly deferred

Theme-store website/integration, hosted service, other providers, operating self-hosted Zitadel,
private-network connectivity, unattended fleet updates and an in-CMS updater. Theme family/
version links, upgrade offers, automatic switching, inheritance graphs and document conversion.
Component overrides and version-selection workflows. Generic plugin/config/provisioning systems.

Installed themes may coexist as ordinary items; deferring version workflows must not prevent
that. Existing component IDs and saved content remain compatible. No automatic merging,
reconciliation or repair of site-owned themes belongs in this MVP.

#### Official references

Previously inspected documentation; verify applicable versions when implementing, especially
provider permissions. These support mechanisms, not a claim that our design has passed tests.

- [pnpm 10 workspaces](https://pnpm.io/10.x/workspaces): packing workspace dependencies.
- [Vite library builds](https://vite.dev/guide/build.html#library-mode): entries, externals and CSS.
- [Vue Router names](https://router.vuejs.org/guide/essentials/named-routes.html) and
  [metadata](https://router.vuejs.org/guide/advanced/meta.html): route identities and shared guards.
- [SQLite UPSERT](https://www.sqlite.org/lang_upsert.html) and
  [D1 batches](https://developers.cloudflare.com/d1/worker-api/d1-database/): targeted conflicts
  and database transaction boundaries, not transactions spanning provider calls.
- [Tiptap Node API](https://tiptap.dev/docs/editor/extensions/custom-extensions/create-new/node):
  editor registration and HTML parsing/rendering compatibility.
- [Cloudflare Deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/),
  [OAuth clients](https://developers.cloudflare.com/fundamentals/oauth/create-an-oauth-client/)
  and [Pages migration](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/):
  bootstrap options, not an agreed hosting migration.
- [Zitadel API access](https://zitadel.com/docs/guides/integrate/zitadel-apis/access-zitadel-apis),
  [applications](https://zitadel.com/docs/reference/api/application) and
  [self-hosting](https://zitadel.com/docs/self-hosting/deploy/compose): identity setup boundaries.
