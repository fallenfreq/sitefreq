---
id: T-003
name: 'Component blocks described by their own files'
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2026-12-10
completed:
related: [T-300, T-315, T-316]
---

**Component blocks described by their own files.** Today a component block's ID, element name,
settings (their defaults and choices) and what it holds are typed in the editor's list
(`editorComponents.ts`), repeating the defaults and choices its Vue file's props already have.
Instead: the Vue file is the one source, read at build time (`vue-component-meta`, as the
choices are only TypeScript types) by the editor and by `pnpm docs:lists`; a site's default
blocks are a list of IDs, as the component store will use. Then a Reference page lists the
default blocks (each one's name, element, what it's for, settings and what it holds), made from
that data; its title for the owner.

## Decided (owner, 2026-12-30)

- **A component says what its settings take once, in its TypeScript props.** The build keeps the whole shape,
  each property and whether it's required, for the editor.
- **A list or a group of fields can be a setting,** written by hand as JSON in the Attributes panel, or from saved
  data (T-316): `{{team}}`. A component is given the value and never knows where it came from, so none says
  it takes data.
- **What's given is checked against that shape:** as it's written, as an entry used in a setting is saved, and after
  a deploy, when an admin's browser draws the pages again. What doesn't fit is said with its place ("item 1 has no
  role"), and never stops a page opening in the editor.
- **`site-nav` gets a `menu` setting,** `{{mainMenu}}` unless it's changed, so a site can have a second menu.

## To prove first

- Reading the types in a site's own build and its dev server. Tried on one component by itself: lists, groups,
  optional properties and choices (`2 | 3 | 4`) are read in full.
- The shape read, made into JSON Schema and used to check a value. A prop typed `any` can't be checked, and one that's
  a function or a component can't be written on a page.
