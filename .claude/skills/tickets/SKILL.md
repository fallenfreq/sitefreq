---
name: tickets
description: See, write and close the project's tickets (its open work). Use at a session's start to see the open work, when something new to do comes up, and when work finishes a ticket.
---

The rules are `CONTRIBUTING.md`, "Tickets"; the fields are `tickets/README.md`.

- **See them:** `pnpm tickets` (`--all`, `--epic <name>`). It also checks every ticket.
- **Write one:** copy its type's template from `assets/` to
  `tickets/T-<next number>-<short-name>.md`, with that number as its `id`. Fill what's known
  and drop a heading that doesn't apply. Write it for someone with no memory of this
  conversation.
- **Close one:** as `CONTRIBUTING.md` says, never by deleting it.
