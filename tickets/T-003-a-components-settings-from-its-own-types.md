---
id: T-003
name: "A component's settings come from its own types, and can be a list"
epic: Bigger work
type: feature
state: done
priority:
created: 2026-12-10
completed: 2026-12-30
related: [T-112, T-300, T-315, T-316]
---

## Who it's for and the problem

Page builders, and whoever makes a component for them. A component on a page can be given a
fixed choice, such as how many columns, some text or a number. It can't be given a list, so:

- **A second nav can't have links of its own.** An admin can add a `footer_menu` entry on the Data page (T-316), but
  Sitefreq's nav (`site-nav`) has no settings and always shows Main menu.
- **A team shown on two pages, through a "Team list" component a site makes,** has its people in the code. A
  page builder can't give it them by hand, and a list on the Data page can't be shown on a page at all: only a text or a
  number can, in a sentence or a link.

And each setting is written twice in code: its default and choices are in the component's Vue file, and again in the
editor's list (`editorComponents.ts`, or a site's `components`). That's T-112, which this does.

## What it should do

A Team list component says what it takes once, as any Vue component does:

```ts
defineProps<{ team: { name: string; role: string; photo?: string }[] }>()
```

A page builder then gives its `team` setting a value in the Attributes panel or the code view, either way:

- **by hand,** as JSON: `[{ "name": "Al", "role": "Baker" }]`;
- **from saved data:** `{{team}}`, so one list shows in many places and is changed in one.

`<site-nav menu="{{footer_menu}}">` is a second nav with its own links.

## Decided (owner, 2026-12-30)

- **A component never knows about saved data.** It's given a value, whichever way it was written, so none says "I take
  data", and any setting can be written either way.
- **What a setting takes is said once, by the component's TypeScript type.** The build reads it, each property and
  whether it's required, and keeps it for the editor. No schema is written beside it.
- **An entry's type is its own** (T-316), and never names a component. When the two are joined, the entry's value is
  checked against what the setting takes, not one type against the other.
- **What doesn't fit is said with its place** ("item 1 has no `role`"): as it's written, as an entry used in a setting is
  saved, and after a deploy, when an admin's browser draws the pages again. A list written by hand goes out of date
  in the same way, so the same check covers both. It never stops a page opening in the editor.
- **`site-nav` gets a `menu` setting,** Main menu (`{{mainMenu}}`) unless it's changed.
- **JSON for now.** A form for it is T-315, which isn't a priority.

## Settled as it was built

- **A component is never given a value its type refuses.** It has its own default instead; one that needs that setting isn't
  shown to visitors, and the editor holds its place with a box of its name.
- **What doesn't fit is a problem on the block, never a refusal,** in the code view too, which used to refuse
  `columns="9"`.
- **The Data page warns, with the pages, and still saves,** as two components may want different things of one list.
  Taking away a value a page uses is still refused.
- **Extra properties are accepted,** as TypeScript accepts them.
- **`{{…}}` works in any text of a setting,** a list's written by hand too.
- **A choice, a number and a tick box take saved data in the code view only.** A way to pick it in the panel may come later.
- **Both menus are one type,** exact: an address or children, never both. The first plan was to leave that unchecked.
- **Accepted limits:** a setting whose name a component drops is lost at the page's next save; a value named inside a longer setting isn't
  checked on the Data page. How it works: docs/sites.md, "Its page components"; docs/editor.md, "A component's settings".

## Later, with the component store

The rest of a block's description (its ID, tag, what it holds) in its own file too, a site's default blocks as a list of
IDs, and a Reference page of the default blocks made from them.
