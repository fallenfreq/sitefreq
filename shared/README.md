# @sitefreq/shared

What the api, the client and the validator all need, used as is: TypeScript with no build (Node
strips the types, and Vite and Cloudflare's bundler read it), so no side builds it and none waits
on another's build. Keep it free of dependencies.

- `slug.ts`: what a slug may hold, and making one from a name.
- `layouts.ts`: the `sl-` layout classes as lists, for the fixed CSS and the validator.
- `headings.ts`: what a heading's prominence class looks like, for the heading block and the
  validator.
- `corners.ts`: the CSS properties that set a box's corners, for the Corners tool and the
  validator.
- `textLooks.ts`: the looks text can take (a colour, a font, a size…) as the theme's fixed slots,
  whether a class is one, and whether a span is text's looks or a span block, for the text style
  mark, the Font tool and the code view's check, and later the validator.
- `vocabulary.ts`: the SF system's classes, each with its kind and meaning, for the API's seed
  and the design system pages' class lists (`pnpm docs:lists`).
- `tokens.ts`: the SF system's tokens, each range or semantic token with its kind, its meaning and
  the classes it makes, for the seed's values, the generator, the editor's swatches and the theme
  system pages' token lists (`pnpm docs:lists`).
- `docs.ts`: which docs the site shows everyone and which only admins, for the client's build
  and the API's.
- `test/types.ts`: what the types refuse, kept by `pnpm typecheck`.
- `tsconfig.json` (`pnpm typecheck`): the repo's shared strict settings, as `validator/`'s are.
  A file imports another by its `.ts` ending (`textLooks.ts` imports `tokens.ts`), which the
  API's check refuses (TS5097) without `rewriteRelativeImportExtensions` in
  `api/tsconfig.base.json`.
