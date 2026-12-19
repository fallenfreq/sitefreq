---
id: T-202
name: 'The main theme is never one built on another'
epic: 'Split: safe setup and themes'
type: bug
state: unstarted
priority:
created: 2026-12-19
completed:
related: [T-177, T-181, T-185]
---

## What happens

The list of themes that are on (T-177) takes its first theme as the main one, which styles the whole
page. Its check (`setEnabledThemes`, `api/src/domain/themes.ts`) refuses an empty list and a theme
whose parent isn't on, but not a theme with a parent in first place: "Dark, then Root" is accepted,
so Dark, built on Root, would become the main theme and the look would break.

## What should happen

The first theme in the list has no parent (a main theme, T-185's "Parent and child"). So the root
theme can't be turned off or removed except by swapping in another main theme (owner, 2026-12-19);
an empty list and deleting a theme that's on are already refused. The message names the theme and
says a main theme must come first.

## How to see it

No screen changes the list yet: call `setEnabledThemes` with Dark's ID before Root's on a seeded
database. It writes the list.
