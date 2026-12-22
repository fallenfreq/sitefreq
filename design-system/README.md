# @sitefreq/design-system

The design system's data and its validator: what any theme, component or page follows, whichever
platform it runs on. It will one day be its own repo, so other projects can adopt the spec; until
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
  composite token, holds as a CSS type, for the build's check that a value fits what it's set for.
- `layouts.ts`: the `sl-` layout classes as lists, for the fixed CSS and the validator.
- `headings.ts`: what a heading's prominence class looks like, for the heading block and the
  validator.
- `corners.ts`: the CSS properties that set a box's corners, for the Corners tool and the
  validator.
- `textLooks.ts`: the looks text can take (a colour, a font, a size…) as the theme's fixed slots,
  whether a class is one, and whether a span is text's looks or a span block, for the text style
  mark, the Font tool, the code view's check and the validator.
- `themePropertyLonghands.ts`: the longhands each property a theme may set sets, and the logical
  property groups they're in, from W3C's data of the specs, for the build's check that a property
  is made from parts or set plainly, never both. Made by `pnpm properties:longhands`
  (`scripts/themePropertyLonghands.mjs`); its test checks it's current.
- `glossary.ts`: each word a reader of the docs might not know, defined once, from which
  `docs/glossary.md` is made (`pnpm docs:lists`).
- `docs.ts`: how the docs are written: who a doc is for, its title, how a citation names a doc
  and its sections, and the spec's contents, for the docs' checks and the site's docs pages.
- `validator/`: the rules the design system relies on that nothing else checks
  (`design-system/validator/README.md`); `validator/rules.ts` lists every rule.
- `test/`: its own tests (`pnpm --filter @sitefreq/design-system test`, part of `pnpm test`), and
  `test/types.ts`, what the types refuse, kept by `pnpm typecheck`.
- `tsconfig.json` (`pnpm typecheck`): the repo's shared strict settings.
