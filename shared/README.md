# @sitefreq/shared

The platform's code more than one of its parts uses (the API, the client, the docs' checks), as it
is: TypeScript with no build (Node strips the types, and Vite and Cloudflare's bundler read it), so
no side builds it and none waits on another's build.

- `slug.ts`: what a slug may hold, and making one from a name.
- `pageFrames.ts`: the block that makes a page a page frame, and how the server finds it.
- `dataInText.ts`: the site's saved data in a page's words, `{{company.phone}}`: finding it, its value, and
  a page filled in with it.
- `docs.ts`: how the docs are written (who a doc is for, its title, how a citation names a doc and
  its sections, the spec's contents), which docs the site shows everyone and which only admins,
  and which files are /docs pages, for the docs' checks, the client's build and the API's.
- `validator/`: the platform's validator, which builds each of the spec's validator rules
  (`validator/README.md`); `validator/rules.ts` lists every rule.
- `corners.ts`: the CSS properties that set a box's corners, for the Corners tool and the
  validator.
- `textLookWords.ts`: what each text style is called to the author, for the validator's messages
  and the Font tool.
- `glossary.ts`: the docs' glossary: the spec's words and the platform's own (the root theme's and
  the editor's), from which `docs/glossary.md` is made (`pnpm docs:lists`).
- `darkMode.ts`: dark mode's theme class, and what a browser remembers of it, for the client's build and
  the app.
- `elementsHoldingBlocks.ts`: whether each element with a theme look may hold blocks, which says
  where a theme may arrange and size a box's own content. Made by `pnpm elements:blocks` from the
  editor's blocks and HTML's content model; the client's tests check it's current.
- `stamp.ts`: where the build writes its stamp, for the server and the page.
- `stylesheet.ts`: the stylesheet's address.
- `tsconfig.json` (`pnpm typecheck`): the repo's shared strict settings; `pnpm --filter
@sitefreq/shared test` runs its tests, part of `pnpm test`.
