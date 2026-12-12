# Contributing

## Commits

- Messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):
  `type(scope): heading`, as `fix(editor): the toolbar moves left near the right edge`. A hook
  checks each message against the standard's rules (commitlint, `commitlint.config.js`) and says
  what's wrong.
- The body says why, and holds what the code's comments don't: what was tried, measurements,
  history.
- A commit that does a ticket names it in a footer line: `Refs: T-005`.
- Stage your own files by name. Others may be working on the same branch.

## Tickets

- The open work is in `tickets/`, one file per ticket; `tickets/README.md` gives the fields.
- One ticket per piece of work. Each type has a template (`.claude/skills/tickets/assets/`).
- A finished ticket isn't deleted: in the commit that does it, its `state` becomes `done` and
  `completed` gets the day.
