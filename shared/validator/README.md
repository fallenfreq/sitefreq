# The validator

The platform's build of the spec's validator rules (`design-system/validatorRules.ts`), the rules
the design system relies on that nothing else checks: elements in, as hast, and CSS, as
CSSTree; results out. Each rule and why: `docs/design-system/reference/validator-rules.md`; where
the editor shows them: `docs/editor.md`, "The editor".

**The shape.** One core holds the rules that read elements and CSS: those in, results out. It
knows nothing of where they came from, so each place that checks reads what it has into them
and shows the results its own way. A component's code rules read Vue's script, so they're the
IDE linter's own.

- **Elements** are hast, HTML's syntax tree as unified's tools (rehype, MDX) have it: its tags,
  classes, ids, attributes and children. A block's element also has what the block
  always has on the page, which the page doesn't save: a built-in block's own look (a to-do item's
  `sl-split`) and what a screen reader is told of it (an icon's `aria-hidden`), or the classes a
  component draws on its root (the Centre's `sl-center sl-stack`). Never what the editor shows only
  while you work (`sf-on-targeted`, `sf-is-error`, `sf-is-warning`). The editor reads a component's
  from its drawn root, the one thing it reads from the page as drawn; the IDE linter
  from its file, where a class set by a setting is only one that may be set.
- **CSS** is CSSTree's tree, which ESLint's CSS language reads: declarations, values and
  selectors, each with its place in the text. A block's own style, a theme's rules and a
  component's styles reach them alike; the core reads a block's style itself (`readStyle`), so
  every place reads it one way.
- **A rule** carries its name, its type (ESLint's: a problem, or a suggestion that only points
  out the usual way) and its description, as an ESLint rule its `meta.docs.description`: what it
  flags and where, and the section that gives the reason, cited. All three are the spec's: a rule
  writes only its name, and its type and description are read from the spec by it, as is the list
  in `docs/design-system/reference/validator-rules.md` (`pnpm docs:lists`). The type check fails on a rule the spec doesn't list, and on one it
  lists that isn't built (`rules.ts`).
- **A result** is one rule broken: the rule's name and type, its message and what's involved.
  The name is the rule's entry in `docs/design-system/reference/validator-rules.md`, as ESLint
  plugins make a rule's docs link from its name. What's involved is the
  nodes themselves, the same objects the rule was given (elements, or CSS's declarations and
  values), so each place that checks finds them its own way: a block's position in the editor,
  a line in a file.

It takes ESLint's shape, not ESLint: ESLint reads only text, so the editor's blocks would go
through code and back, and the editor would carry ESLint. No HTML linter fits as the core
either: html-validate also reads only text. The elements and the CSS are standard trees, not
ones of our own, as ESLint's own languages each read their language's (Markdown's, CSS's): their
readers, walkers and types come with them.

TypeScript used as it is, with no build: Node strips the types, and Vite and Cloudflare's bundler
read it. It takes nothing from the client or the API: the lists of layouts and the rules' names,
types and descriptions are the spec's (`@sitefreq/design-system`). It walks the elements with unified's
`unist-util-visit` and `unist-util-visit-parents`, and reads and walks CSS with
`@eslint/css-tree`, the copy of CSSTree ESLint's CSS language reads, with its own types: 57 KB
gzipped, as its main entry, the only one typed, loads CSS's syntax data too.

- `core.ts`: what a rule and a result are, running the rules, and reading a block's own style.
- `rules/`: a file for each rule.
- `classes.ts`: an element's classes, and whether it's pinned, for the rules that read them.
- `ownValue.ts`: whether a value is one of its own, for the rules that point one out.
- Read by the client through its exports: `@sitefreq/shared/validator` (the editor's
  page reader, `client/src/editor/readPage.ts`) and
  `@sitefreq/shared/validator/rules/<file>` (the rules the editor runs,
  `client/src/editor/pageRules.ts`, and the client's tests).
- Checks:
    - `tsconfig.json` (`pnpm typecheck`): the repo's shared strict settings, and syntax Node
      can't strip or an import without its ending refused; `test/types.ts` holds what the types
      must refuse. An import ending in `.js` for a `.ts` file passes it, and Node refuses it once
      a test imports the file.
    - ESLint: no casts, `any` or `!` (`eslint.config.js`).
    - `test/`, in Node's runner (`pnpm test`): each page written as HTML (`test/checkHtml.mjs`),
      each block's style as CSS (`test/checkCss.mjs`). `test/rules.test.mjs` checks each file holds one
      rule, each with its own name; `test/docLists.test.mjs`, that each
      is on the spec page's list.
