---
id: T-243
name: 'People pick their own light and dark themes'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-26
completed:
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
- **From a menu button that shows**, which a site can put beside the switch. Not a right click on the switch
  (the owner's first idea): nobody would find it, and it's poor on a phone and by keyboard.

Somefreq's hidden key (Ctrl+Shift+K) already does this for one theme: it sets the person's own light theme,
which the dark mode store keeps. This gives everyone the same, and a dark one.

## To settle

- Whether an admin can leave a theme off the list, as one may be meant for a section alone.
- What a person's own dark theme does on a site with none.
- Going back to the site's: a choice of its own in the list, or picking the site's theme.
- Whether the key pressed a second time goes back to dark, where that's where it was pressed from.
- Browsers that pressed the switch between T-182 and T-238 hold a `dark` of `theme-dark` in what's remembered,
  which nobody picked: a person's own dark theme needs another name there.
