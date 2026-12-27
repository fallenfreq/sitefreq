---
id: T-243
name: 'People pick their own light and dark themes'
epic: 'Split: safe setup and themes'
type: feature
state: done
priority:
created: 2026-12-26
completed: 2026-12-26
related: [T-176, T-182, T-192, T-238]
---

## Who it's for and the problem

Anyone using a site, signed in or not. They get the light and the dark theme the site's admin picked (T-238), and
can only change between those two. Someone who'd rather read in another of the site's themes can't.

## What it should do

Agreed with the owner, 2026-12-26:

- **A person picks their own light theme and dark theme**, starting from the site's. The dark mode switch then
  changes between their two. It changes nothing for anyone else.
- **Everyone can**, with no account: the browser remembers it, as it does the switch's choice.
- **From the themes that are on**, as the page doesn't load the others.
- **A right click on the dark mode switch** opens the two choices (owner, 2026-12-26). Nothing on the switch says
  so, so they're **on the Account page too**, for whoever is signed in, which is also the way on an iPhone, where
  a long press may open nothing.
- **The site keeps its own two**: Somefreq's stay Root and Dark, and Lilac is there for people to turn on.

Somefreq's hidden key (Ctrl+Shift+K) already did this for one theme: it sets the person's own light theme,
which the dark mode store keeps. This gives everyone the same, and a dark one.

## Plan

- **The store** (`darkModeStore.ts`) takes a person's own light and dark themes, by class (`pickOwn`), and holds the rule
  that one theme is never both, for the lists and Somefreq's key alike. Each counts while the site has that theme on,
  else it's the site's. The first script does the same. A person's own dark theme gives them a dark mode where the
  site has none.
- **Remembered** as `ownLight` and `ownDark`, names nothing has used: `light` and `dark` were what the switch was given
  (T-182), and hold what nobody picked. Whoever had Lilac by the key presses it once more.
- **Tabs agree:** what one remembers, the others take, or one still open on the old would write it back.
- **The names** come from the server when the choices are shown (`themes.listPickable`): the page itself knows only
  classes. The same rule as an admin's (`themesForModes`).
- **One component** (`OwnThemes`) is shown in both places. Each list starts with the site's, by name, which is the way
  back, and leaves out the theme the other has.
- **The right click** is the browser's own `contextmenu`, so the keyboard's menu key works on it too, and Android's long press. The
  switch is the popover's button, but to close it only, so a plain press still changes light and dark.
- The editor's own switch has no list: it's in a menu's row already.

## Not here

- An admin leaving a theme off the list, as one may be meant for a section alone: when a site needs it.
- Whether the key pressed a second time goes back to dark, where that's where it was pressed from.

## Accepted limits

- Someone on an iPhone with no account may have no way to pick, and nor has a visitor to a site with no dark theme, which
  has no switch.
- On the greyed switch an admin sees where the site has no dark theme, a right click opens nothing in Safari, which
  sends no click to a button that can't be pressed. They have the Account page.
- An admin with unpublished changes sees the site's two, not their own, until those are over (T-238).
- A theme picked, then built on one that's no longer the main theme, is drawn without most of its look until
  another is picked.

## Progress

- **Built 2026-12-26**, and reviewed three times by a separate agent. Taken, at their causes: Esc lost the keyboard's place;
  a list went blank where the site's dark theme was the person's light one; the rule that one theme is never both was
  the list's alone, so the key broke it (now the store's); the list was out of date after a publish on the same page.
- **Live 2026-12-26**, and tried there: a right click, Lilac picked, kept over a reload, and on the Account page.
