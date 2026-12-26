# @sitefreq/shared

The platform's code the API and the client both use, as it is: TypeScript with no build (Node
strips the types, and Vite and Cloudflare's bundler read it), so no side builds it and none waits
on another's build. Keep it free of dependencies but the design system.

- `slug.ts`: what a slug may hold, and making one from a name.
- `docs.ts`: which docs the site shows everyone and which only admins, and which files are /docs
  pages, for the client's build and the API's. How the docs are written is the design system's
  (`design-system/docs.ts`).
- `darkMode.ts`: dark mode's theme class, and what a browser remembers of it, for the client's build and
  the app.
- `elementsHoldingBlocks.ts`: whether each element with a theme look may hold blocks, which says
  where a theme may arrange and size a box's own content. Made by `pnpm elements:blocks` from the
  editor's blocks and HTML's content model; the client's tests check it's current.
- `stamp.ts`: where the build writes its stamp, for the server and the page.
- `stylesheet.ts`: the stylesheet's address.
- `tsconfig.json` (`pnpm typecheck`): the repo's shared strict settings.
