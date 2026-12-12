---
id: T-151
name: 'The design system as one package nothing reaches into'
epic: 'Split: site from platform'
type: chore
state: done
priority:
created: 2026-12-12
completed: 2026-12-12
related: [T-122, T-157, T-165]
---

The design system will one day be its own repo, so other projects can adopt the spec (T-122,
"The system on its own"). Not now, but the line it would be cut along is drawn now, in code, so it
can't be forgotten or worn away:

- The validator and the design data in `shared/` (classes, tokens, layouts, corners, headings,
  text looks, glossary) become one workspace package. `shared/slug.ts` stays the platform's.
  `shared/docs.ts` mixes the design system's contents with which docs the site shows; split it
  along that line. It is named `@sitefreq/design-system`, under the platform's name (T-165).
- Every user declares it as a dependency and imports only what its `exports` list: pnpm already
  refuses an undeclared package.
- A lint rule refuses a relative import that leaves its package's folder. Today's cases, each to
  go through a package's exports instead: the root `test/` files reading `shared/docs.ts`,
  `shared/textLooks.ts` and `validator/test/`, and `api/scripts/seed.mjs` reading
  `client/e2e/d1Memory.mjs`.
- `CLAUDE.md` gets one line saying why the line is there.

The same rule later keeps the platform out of the site's code (T-157). Today's users: the client
(validator rules, corners, docs, glossary, headings, text looks, tokens), the API (docs, layouts,
tokens, vocabulary) and the validator (corners, headings, layouts, text looks).
