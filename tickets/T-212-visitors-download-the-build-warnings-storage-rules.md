---
id: T-212
name: Every visitor downloads the build warnings' storage rules
epic: 'Split: safe setup and themes'
type: bug
state: done
priority:
created: 2026-12-22
completed: 2026-12-22
related: [T-206, T-207]
---

## What happens

Every visitor's main script carries code only an admin's stylesheet rebuild uses: zod, and the
schemas of a build's stored warnings and stop. Measured on a production build (2026-12-22): the
main script is 992 KB, 318 KB gzipped; without them it's 898 KB, 291 KB gzipped.

The app's start-up code (`client/src/services/stylesheetRebuild.ts`, imported by
`createSiteApp.ts` for every visitor) imports `buildWarningMessage`, which words a build warning as the message an admin reads, from
`api/src/domain/buildWarnings.ts`. That module holds the stored warnings' schemas beside the code
that makes the warnings, as a stored format sits beside its maker elsewhere (`enabledToken` and
`enabledTokensOf` in `themeTokens.ts`), so the import brings the schemas and zod with it.

## What should happen

Visitors download none of it. `buildWarningMessage` gets a module of its own with no zod
(`api/src/domain/buildWarningMessage.ts`, exported as `@sitefreq/api/buildWarningMessage`), which the admin's page
and the seed command import; it takes the warning's type from `buildWarnings.ts` as a type only.
The builder itself still uses zod (the theme file's schema), so zod stays in the builder's own
file, which only admins load.

## How to see it

Build Somefreq (`pnpm build`) and look in the main script that `somefreq/dist/index.html` names
(`assets/index-*.js`): before the fix zod's own code is in it (its `ZodError`, `$ZodType`); after
it, zod is only in the lazy `stylesheetBuilder-*.js`.
