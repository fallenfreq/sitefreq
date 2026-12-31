---
id: T-343
name: Scrollbars change from dark to light
epic: Theme and classes
type: bug
state: unstarted
priority:
created: 2026-12-31
completed:
related: [T-260, T-338]
---

## What happens

In Chrome on a Mac, scrollbars in the app sometimes look dark and sometimes suddenly look light, with a grey
track. Seen while trying T-338's code box.

## To find out first

- Which of these it is: Chrome's thin overlay bar picks dark or light from the background behind it; it widens
  and shows a grey track when the pointer is over it; and it becomes a permanent bar when a mouse is connected
  or System Settings says always show.
- No theme sets `color-scheme` or `scrollbar-color`, so a Dark theme may get light permanent bars. Whether
  that is the theme's to say, and how a theme says it.
- The themes drop a scroll area's fades where it shows its scrollbars (`sl-scrollbars`), so since T-338 a code
  box doesn't fade. On a Mac, whose scrollbars show only while scrolling, nothing then shows that code is cut
  off. Whether that is right.
