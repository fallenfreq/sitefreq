---
id: T-175
name: A reference of what a site can import, made from the code
epic: 'Split: site from platform'
type: chore
state: done
priority:
created: 2026-12-14
completed: 2026-12-14
related: [T-155, T-157, T-158, T-160]
---

`docs/sites.md` documents a site's settings, what startup refuses and the server helpers, but what
a site imports from the platform's client (`client/src/index.ts`) is named only as a group in one
sentence. About twenty exports go undocumented: `SiteNav` and its item types, `accountLinks`, the
sign-in helpers, `DarkModeSwitch`, `BasicFooter`, `StackableSheet`, the buttons, toasts, prompts,
`addKeyCombo`, the dark mode store, the component types and `enumAttr`. Several have no `/** */`
comment either. The owner asked for at least these to be documented until page frames come.

Proposed (owner agreed to the ticket; the approach is to be confirmed when it starts): a new
section of `docs/sites.md` listing what a site can import, written by `pnpm docs:lists` from the public entry,
as the design system's class and token lists are: each export with its `/** */` comment, and each
component's props and slots read by `vue-component-meta` (Vue's own tool for this, which reads
their comments too). `pnpm test` fails when the section is out of date or an export has no
comment, so an export can't be added undocumented. This is how TypeScript libraries do it
(TypeDoc, API Extractor). The same could later cover `@sitefreq/api/server`'s exports, which
`docs/sites.md`, "Its calls", names by hand.

**Since (stage 1 review, 2026-12-14):** the first version read the code itself (signatures cut
from the source text, prop types by patterns). Owner: never our own parsing, always ask a source
like TypeScript. So TypeDoc (with typedoc-plugin-markdown) writes the code part, grouped by kind
(topic groups made the plugin's anchors miss; owner chose kind over loosening the link check), and
its checks (no comment, a type a site can't import) fail `pnpm test`;
vue-component-meta reads the components, which TypeDoc can't, with prop types asked of
TypeScript, and Prettier wraps the page.
