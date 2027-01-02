---
id: T-366
name: "Pages served by Vite's dev server don't start"
epic: Small clean-ups
type: bug
state: unstarted
priority:
created: 2027-01-02
completed:
related: [T-003]
---

`pnpm dev:vite` (README.md, "Developing") shows "This page couldn't load. Refresh to try again." on every page: the
browser refuses `SfButton.vue` with a syntax error. Found with T-003's settings in place; not seen in a built
site, so no check catches it.

`withSettings` (`client/build/componentSettings/plugin.ts`) puts a component's settings on its default
export by finding that export with a pattern that reads one line. Vite's dev server writes it over several
(`export default _export_sfc(_sfc_main, [` and the rest below), so the settings land inside the list and the code
doesn't parse.
