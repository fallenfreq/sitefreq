---
id: T-366
name: "Pages served by Vite's dev server don't start"
epic: Small clean-ups
type: bug
state: done
priority:
created: 2027-01-02
completed: 2027-01-02
related: [T-003]
---

`pnpm dev:vite` (README.md, "Developing") shows "This page couldn't load. Refresh to try again." on every page: the
browser refuses `SfButton.vue` with a syntax error. Found with T-003's settings in place; not seen in a built
site, so no check catches it.

`withSettings` (`client/build/componentSettings/plugin.ts`) puts a component's settings on its default
export by finding that export with a pattern that reads one line. Vite's dev server writes it over several
(`export default _export_sfc(_sfc_main, [` and the rest below), so the settings land inside the list and the code
doesn't parse.

## Done (2027-01-02)

Measured: the Vue plugins reprint a TypeScript component's code with Oxc, whose printer breaks the
export's list over several lines when it has three or more entries. In development the list gains `render`
and `__file`, so any TypeScript component with a template and a scoped style reaches three. A production
build usually keeps one line. So a plain `tsdown` run (without `NODE_ENV=production`) failed the same way,
and so would an installed site's own dev server, which uses this plugin.

`withSettings` now finds the default export by parsing the code with Vite's parser (`parseSync`), and wraps
it from the `default` keyword to its end. Starting at the keyword keeps the Vue plugins' `/* @__PURE__ */`
on the component, so one nothing uses is still dropped. Not used: Vue's custom blocks (they need a block
written in the component) and appending to `_sfc_main` as Storybook does (the plugins' internal name, and a
side effect that stops an unused component being dropped). Checks: a component served by Vite's dev server
parses (client/test/componentSettings.test.mjs). Reaches installed sites with the next release.
