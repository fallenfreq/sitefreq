---
id: T-003
name: 'Component blocks described by their own files'
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2026-12-10
completed:
related: []
---

**Component blocks described by their own files.** Today a component block's ID, element name,
settings (their defaults and choices) and what it holds are typed in the editor's list
(`editorComponents.ts`), repeating the defaults and choices its Vue file's props already have.
Instead: the Vue file is the one source, read at build time (`vue-component-meta`, as the
choices are only TypeScript types) by the editor and by `pnpm docs:lists`; a site's default
blocks are a list of IDs, as the component store will use. Then a Reference page lists the
default blocks (each one's name, element, what it's for, settings and what it holds), made from
that data; its title for the owner.
