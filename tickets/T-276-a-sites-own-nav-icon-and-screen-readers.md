---
id: T-276
name: "A site's own nav icon and screen readers"
epic: Small clean-ups
type: bug
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-240]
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
