---
id: T-343
name: Scrollbars change from dark to light
epic: Theme and classes
type: bug
state: done
priority:
created: 2026-12-31
completed: 2027-01-01
related: [T-260, T-338, T-358]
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

## Found (2027-01-01)

The cause is `color-scheme`. No theme sets it, so the browser draws its own parts (scrollbars, form
controls, date pickers) light on every page, a dark one too, whatever the device asks for. Chrome's
thin Mac scrollbar picks its thumb's colour from what's behind it, so it looks right until the
pointer is over it: then it widens and shows a track, which follows `color-scheme`, white.

The owner compared it on the T-338 code box mock in Dark, with and without `color-scheme: dark`:
without, the hover track is white, as first seen; with it, it looks normal.

A plain test page without `color-scheme` didn't show it: its scrolling box had its own dark
background, while the mock's is see-through over a dark panel. We think Chrome takes the track's
colour from the scrolling box's own background when it has one, and from `color-scheme` when it
doesn't. Not checked further: the fix works either way.

## What it does (owner, 2027-01-01)

A theme says whether it's light or dark, and Sitefreq tells the browser. The owner chose the theme
saying it over Sitefreq working it out from the page's colour.

- A theme file's `colorScheme`, `"light"` or `"dark"`, is required in every theme, a child too: one
  that leaves it out can't say it wrong by accident, and a child's would be the nearest theme's
  around it, not its parent's (a child of Root worn inside a dark page would turn dark). Root says
  light, Dark dark. A Sitefreq setting beside `codeColors`, not the spec's. A theme's rule may still
  set `color-scheme` on a box within its area.
- Each theme's `color-scheme` is written with its tokens, wherever they go: on the page (`:root`)
  for the main theme, so the page's own scrollbar follows, and on every element wearing a theme's
  class, `<html>` when it's the light or dark theme.
- Stored on each release, never blank. Releases stored before it are dark when theirs is the site's
  dark theme or is Sitefreq's Dark, else light; the migration ends as a design save.
- A file without it is refused at install, as any file missing a required field. The format takes
  something away: the release is `--format takes-away`, so Root, Dark, test-site's example and
  Somefreq's lilac each get it, a new version and `engines` stamped at that release.

## Done (2027-01-01)

Released in Sitefreq 0.9.0 (9c28add9), a format change that takes something away. Two release
fixes came with it: the release begins the new theme format itself, and re-stamps test-site's
themes. The release's browser checks found T-338 faults, fixed with it: typing over all of a code
box's code lost it, and a check's wheel took Chrome back a page on Linux. Live on Somefreq:
Renovate's PR 17 carried 0.9.0 with Lilac's `colorScheme` (merged as beef4b6); Root 2.135.10,
Dark 1.0.6 and Lilac 1.0.3 published on the themes page; the live theme tables check clean, and
the stylesheet says `color-scheme` light for Root and Lilac and dark for Dark.

## Left for later

- Whether the Themes page offers only dark themes as the dark one.
- A warning when a theme's `colorScheme` and its page's colour disagree.
- On a dark page, Chrome paints an opaque backdrop behind an embedded page that says no
  `color-scheme` (an accepted limit; a YouTube player fills its box, so it doesn't show).
- A code box lost its fades to its scrollbars in T-338, and a Mac shows them only while scrolling,
  so nothing then shows code is cut off (the third question above): T-358.
- A release that makes Root a major (a token Root sets taken away) would fail its own checks:
  test-site's example theme keeps `parent.versions` `^2.x`, and the release's re-stamp of
  test-site's themes doesn't rewrite it as it does Dark's (found reviewing the release fixes).
