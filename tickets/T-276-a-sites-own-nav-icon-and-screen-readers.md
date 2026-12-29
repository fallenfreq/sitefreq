---
id: T-276
name: "A site's own nav icon and screen readers"
epic: Small clean-ups
type: bug
state: done
priority:
created: 2026-12-27
completed: 2026-12-29
related: [T-240, T-304]
---

## What happens

A site can give a nav item a component as its icon (`client/src/components/navItems.ts`). `NavIcon` hides it from
screen readers, as the item's title is its name. Two faults, which show in no nav here today:

- Anything the icon says beyond the title is lost, such as a count on a basket. The docs suggest an icon "that
  shows whether you're signed in" and don't say it's hidden.
- A component with two root elements, or with `inheritAttrs: false`, isn't hidden: Vue doesn't pass `aria-hidden`
  on to it. It's read out beside the title.

## What should happen

`NavIcon` puts the icon in a hidden element of its own, so any component is hidden, once that's seen to leave the
layout as it is. `icon`'s docs say it's for sight only: what it shows belongs in `title` too.

The test site's nav gets an icon that draws itself, so a check covers it: the only component icon there now hides
itself, and the nav checks pass without `NavIcon`'s hiding.

## Done

No wrapper (owner, 2026-12-29): measured in Chrome and WebKit, under both themes, wide and at a phone's width,
every wrapper moved the nav (the icon-only Account button 8 px wider, or a menu row's icon losing its room beside
the words), and the ones that didn't needed new CSS and still moved the Account button or a menu row. So `icon`'s docs say it's for
sight only, what it shows goes in the title too, and a component needs one root element that takes attributes, as
one has by default: a two-root component, `inheritAttrs: false` or a functional one without props isn't hidden.
Since T-304 a menu from saved data names a font icon only, so a component icon comes from a site's own nav built on
`SiteNav`: the test site's `nav-icon` settings have one that doesn't hide itself, and a check fails if the nav
stops hiding it.
