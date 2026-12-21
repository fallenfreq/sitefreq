---
id: T-184
name: 'The ticket reader reads YAML with a library'
epic: Small clean-ups
type: chore
state: done
priority:
created: 2026-12-15
completed: 2026-12-16
related: [T-159]
---

The ticket reader (`.claude/skills/updating-tickets/scripts/readTickets.mjs`) reads a ticket's
front matter line by line itself, so a `related` list longer than Prettier's 100 characters,
which Prettier wraps onto several lines, is refused as not a list. Found closing T-159, whose
list had to stay short. Read the front matter with a YAML library instead of our own parsing.
