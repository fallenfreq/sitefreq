# @sitefreq/design-system

The spec's data: what any theme, component or page follows, whichever platform it runs on, and
the spec's version. It holds only what the spec states, as data, and plain look-ups into it;
what reads pages, CSS or docs, or applies the spec's rules (the validator), and CSS's own facts,
are a platform's. It will one day be its own repo, so other projects can adopt the spec; until
then the platform uses it only through its `exports`, and it imports nothing of the platform's.
The spec itself is `docs/design-system/README.md`.

TypeScript with no build (Node strips the types, and Vite and Cloudflare's bundler read it), so
nothing builds it and none waits on its build. A file imports another by its `.ts` ending
(`textLooks.ts` imports `tokens.ts`), which the API's check refuses (TS5097) without
`rewriteRelativeImportExtensions` in `api/tsconfig.base.json`.

- `vocabulary.ts`: the SF system's classes, each with its kind and meaning, for the API's seed
  and the design system pages' class lists (`pnpm docs:lists`).
- `tokens.ts`: the SF system's tokens, each range or semantic token with its kind, its meaning and
  the classes it makes, for the seed's values, the generator, the editor's swatches and the theme
  system pages' token lists (`pnpm docs:lists`); and what each kind of token, and each part of a
  composite token, holds as a CSS type.
- `layouts.ts`: the `sl-` layout classes as lists: which arrange, collapse or hold a container.
- `headings.ts`: what a heading's prominence class looks like.
- `elements.ts`: the HTML elements a theme gives a look to, and the decorations it may draw.
- `themeProperties.ts`: the CSS properties a theme may set, and on what.
- `textLooks.ts`: the text styles (a colour, a font, a size…), each one of the theme's fixed
  ranges, as classes.
- `validatorRules.ts`: the rules the spec relies on that nothing else checks, each with its name,
  type and description, from which the page's list is made (`pnpm docs:lists`). A platform's
  validator builds each one (the platform's is `shared/validator/`).
- `glossary.ts`: each word of the spec's, or CSS's, a reader might not know, defined once; the
  platform adds its own (`shared/glossary.ts`), and `docs/glossary.md` is made from both.
- `version.ts`: the spec's version, which the release command sets.
- `test/`: its own tests (`pnpm --filter @sitefreq/design-system test`, part of `pnpm test`), and
  `test/types.ts`, what the types refuse, kept by `pnpm typecheck`.
- `tsconfig.json` (`pnpm typecheck`): the repo's shared strict settings.
