---
kind: open-work
for: [maintainers]
---

# Tickets

The project's open work, one file per ticket: what isn't done, ideas not yet decided, and known
issues that are still true. A ticket's fields are named after Shortcut's story fields, so each file
can be brought in as one story. What was done, and why, is in the commit messages.

## Current state (resume here)

The platform split is under way, one stage at a time; its epics start with `Split:`. Stage 1,
the site apart from the platform, is T-151 to T-158, T-165 and T-166: the rename to Sitefreq (T-165)
first, then the design system's package (T-151), and a site's own server side (T-166) after
Somefreq's package (T-157). All are done and reviewed, as is T-175 (a reference of what a site
can import). Stage 2, safe setup and themes, is T-177 to T-183, in that order (T-177 and T-178 done),
with T-185 (the theme data shape, agreed) before T-179, and T-190 (the new tables) between T-179
and T-180; its plan's text is in T-159. T-179's format and Root and Dark as files are done, and
T-190 is done and live (themes stored in T-185's tables, the old ones dropped), and so is T-201's
core (the stored stylesheet). T-204 (theme versions) is designed, and T-206 (an update keeps what
still works) is done and live. T-207 is done (a push of only tickets doesn't deploy, by a
Cloudflare setting; every deploy still rebuilds the stylesheet once), and T-212
(visitors downloaded the build warnings' storage rules) is done. T-180 is next, its order agreed:
its checks (T-213 to T-216 and T-221) are done, in every build, with the 2.0.0 release they make;
then T-204's storage, then the install. T-222 (shorthands on the property list) waits for after.
Beside it, T-117 is decided, its plan drafted and under review (one pick-one row for the editor's
chips and colour swatches).
Each later stage is one placeholder ticket holding its part of the plan (T-160 to T-164),
cut into tickets when it starts.

Then the tickets move to GitHub Issues, each in the repo its code is in, with an epic as a
parent ticket whose sub-issues may sit in other repos, and one private Projects board over all.

## A ticket

A file named by its ID and a short name, as `T-127-loud-save-again.md`. Its front matter holds these
fields, then its text follows:

| Field       | What it holds                                                                  |
| ----------- | ------------------------------------------------------------------------------ |
| `id`        | `T-` and three digits, as in the file name; a new ticket takes the next number |
| `name`      | Its title, in quotes where YAML needs them, with no full stop at the end       |
| `epic`      | The area it belongs to, such as `Editor`                                       |
| `type`      | `feature`, `bug`, `chore`, or `idea` for one not decided                       |
| `state`     | `unstarted`, `started` or `done`                                               |
| `priority`  | Blank, or `highest`, `high`, `medium` or `low`: the owner sets it              |
| `created`   | The day it was written, as `2026-12-12`                                        |
| `completed` | The day it was done; blank until then                                          |
| `related`   | The tickets its text names, as `[T-014, T-090]`; `[]` if none                  |

A ticket's text names another by its ID, and cites it as a doc's section is cited, by its name
in quotes: `(T-127, "A loud Save again")` (docs/README.md, "Citing a doc").

Writing and closing one: `CONTRIBUTING.md`, "Tickets".

## Listing them

`pnpm tickets` lists the open tickets, one a line: ID, epic, age in days, priority, state and
name, those with a priority first, then by ID. `--all` adds the done ones, and `--epic Editor`
shows one epic's. It and `pnpm test` refuse a ticket with a field missing or a value not allowed,
an ID twice, or a ticket named that isn't there
(`.claude/skills/updating-tickets/scripts/readTickets.mjs`).
