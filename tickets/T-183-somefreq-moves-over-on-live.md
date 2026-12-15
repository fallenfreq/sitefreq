---
id: T-183
name: 'Somefreq moves over on live'
epic: 'Split: safe setup and themes'
type: chore
state: unstarted
priority:
created: 2026-12-15
completed:
related: [T-159, T-177, T-178, T-181]
---

Somefreq's live database was set up by the reset seed, and has to move to the new model without
looking different or being reset. Apply the stage's migrations on live: every theme on in today's
order (T-177), Root's class (T-178), the setup record (T-181). Compare live pages before and
after, in light, dark and pink. Ask the owner before each live step.

Once the push that stops reading it is live, drop the themes' `is_root` column (T-177): nothing
reads it after T-177, and it's a plain `DROP COLUMN`, so no tokens or rules go with it.
