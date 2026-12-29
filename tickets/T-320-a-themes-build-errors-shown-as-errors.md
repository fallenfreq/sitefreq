---
id: T-320
name: "A theme's build errors are shown as errors"
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-29
completed:
related: [T-307, T-232]
---

## Who it's for and the problem

Admins. The site's stylesheet build finds problems in its themes and stores each one as a warning,
whatever its severity, so the Themes page lists them all in a theme card's warning box (T-307).
Some are errors by the build's own measure, and some come up only when the stylesheet is built,
after the theme was installed:

- a whole theme left out of the stylesheet, as its parent isn't on before it or its class can't be
  read;
- a theme built on a theme that is itself built on another (themes are two levels deep);
- a theme made on a newer Sitefreq, after Sitefreq is rolled back;
- a name this Sitefreq doesn't have, left out (after a platform update, say).

A theme missing from the site reads the same as an untidy value.

## What it should do

A card shows the errors apart from the warnings, in a box with the danger variant, so an admin sees
which ones break something.

Questions when picked up:

- A stored warning keeps what the build did with a piece but not its severity. What was done
  settles it for a piece left out or never written (an error) or deprecated (a warning), but not
  for a kept piece or advice, which can be either. Store the severity with each warning (a change
  to the stored format), or show errors only where what was done says so?
- Whether the notice on other admin pages ("The site's themes have warnings") says errors too.
