---
id: T-182
name: 'The dark switch knows only light and dark'
epic: 'Split: safe setup and themes'
type: feature
state: done
priority:
created: 2026-12-15
completed: 2026-12-26
related: [T-159, T-177, T-179, T-180, T-190, T-192, T-232, T-238]
---

## Who it's for and the problem

A site's developer. The dark mode switch changes between two looks fixed in the platform's code: Root,
and Root with Dark on it. A site with a light and a dark theme of its own can't use it: Dark would go on
the page beside the site's own theme, and the two would mix. The same code holds Somefreq's hidden pink
mode, which is no business of the platform's.

## What it should do

- **The switch takes the two themes it changes between** (owner, 2026-12-26), by their classes:
  `<DarkModeSwitch light="theme-lilac" dark="theme-lilac-night" />`. Each is the main theme or one built on
  it. Left out, they're the main theme and Dark, as now. It's a component like any other: there's no
  setting of the site's for it, as was first agreed (2026-12-24).
- **The page wears one of the two, never both.**
- **With either theme off**, it's as T-232 has it for Dark: the page is light, visitors see no switch, and an
  admin a greyed one that says why.
- **It's remembered** (owner, 2026-12-26): the browser keeps the two themes, and light or dark once it's
  chosen, so a reload, a new tab and the editor open in it, before anything is drawn. Until it's chosen
  the page is as the device asks. In local storage rather than the account, as most visitors have none.
- **The editor's own switch keeps the page's two themes**, as the site's nav isn't there to say them.
- **Pink leaves the platform's code**: the store knows light and dark only. Somefreq's key
  (Ctrl+Shift+K) stays, in its own code, and turns Lilac on and off as its light theme (owner, 2026-12-26). It
  does nothing where Lilac isn't on.

## Since changed

T-238 (owner, 2026-12-26): the switch is given no themes. It changes between the site's light and dark
themes, which an admin picks on the themes page. What's remembered stays.

## Accepted limits

- In a browser that has opened none of the site's other pages, nothing says a pair of the site's own: the
  editor has the main theme and Dark, and a page's first blank moment is in one of those.
- A choice made in one browser isn't in another.
- A site that takes its switch away leaves those who have visited it as they were: in its two themes, and
  in dark if they chose it.
