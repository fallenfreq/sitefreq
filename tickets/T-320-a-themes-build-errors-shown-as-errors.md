---
id: T-320
name: "A theme's build errors are shown as errors"
epic: Editor
type: feature
state: done
priority:
created: 2026-12-29
completed: 2026-12-29
related: [T-307, T-232]
---

## Who it's for and the problem

Admins. The site's stylesheet build finds problems in its themes and stores each one as a warning,
whatever its severity, so the Themes page lists them all in a theme card's warning box (T-307).
Some are errors by the build's own measure. Install refuses a theme with errors, so one on a card
means something changed after it went in:

- a theme made on a newer Sitefreq, after Sitefreq is rolled back;
- a name this Sitefreq doesn't have, left out (after a platform update, say);
- a token added by a platform update with no default, which the main theme doesn't set.

A whole theme left out (its parent not on before it, its class unreadable) or built two levels
deep can't come about through the app: the list of themes that are on and install refuse them, so
only damaged data shows them.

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

## Done

Each stored warning keeps the severity the build gives it, and errors are stored first, so past the
size limit warnings are cut before errors. No migration: stored warnings are read only by the
release that stored them. A card shows "N errors" in a box with the danger variant, above the
warning box. The notice on other admin pages says "The site's themes have errors." with the danger
variant when there are any, and "warnings" as before otherwise. A value never written is an error
as it was: it would load from another address, which is never written.
