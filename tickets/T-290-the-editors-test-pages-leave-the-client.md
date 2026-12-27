---
id: T-290
name: "The editor's test pages leave the client"
epic: 'Split: a release to install'
type: chore
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-160, T-250, T-251]
---

The client's package carries the editor's two fixture pages, and every site built on it serves
them: `/editor?seed=tests` opens the layout test cases the browser checks use
(`client/src/config/editor/testContent.html`, 42 KB built), and `/editor?seed=true` the demo's
sample page (`initialContent.html`), both loaded by `client/src/views/TiptapEditorDemo.vue`
(`whatOpens`). `/editor` needs no sign-in. The test cases load only when asked for; the sample
page (24 KB) is imported with the editor's own code, so it comes with every `/editor` and
`/editor/:slug`. Neither is a site's content: T-160 classed both fixture branches as
development tooling, not what a new site starts with, and none of its stage-3 tickets took them.
T-250 left them in on purpose.

They move to test-site, which the client's browser checks already run against
(`client/playwright.config.ts`, `webServer`), so the checks open the same cases there, and the
client's package and its `/editor` route lose both branches. How the checks open a test page
in test-site is this ticket's to settle, and what names the address changes with it
(`client/README.md`, "Checks"; `.claude/rules/design-system.md`). T-251's outside check, which runs one browser check
against the installed packages on a copy of test-site, then carries the cases with that copy.
