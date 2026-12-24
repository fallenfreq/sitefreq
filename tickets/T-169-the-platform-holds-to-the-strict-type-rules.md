---
id: T-169
name: 'The platform holds to the strict type rules'
epic: Small clean-ups
type: chore
state: started
priority:
created: 2026-12-13
completed:
related: [T-157]
---

The shared lint settings (`eslint-config/`) hold all code to the strict type rules by default:
no casts, no `any`, no `!`, methods typed as properties. The owner wants the platform strict.
Its older code doesn't hold to them yet, so the API's and the client's lint settings turn off the
rules each breaks. Counted on 2026-12-13:

| Code           | Casts | `!` | `any` | Method style |
| -------------- | ----- | --- | ----- | ------------ |
| `client/src`   | 58    | 27  | 4     | 1            |
| `client/e2e`   | 33    | 491 | 3     | 0            |
| `client/` rest | 8     | 0   | 0     | 0            |
| `api/src`      | 10    | 1   | 1     | 18           |
| `api/scripts`  | 0     | 0   | 1     | 0            |

Each place gets a real type (a narrowing check, a library's own type) rather than a different way
round the rule, and each part's exception goes once it holds. Somefreq's map demo turns off the
same rules in its own settings; that's the site's choice, not the platform's.

Since 2026-12-24 the API holds to every strict rule and its exception is gone; the client's is
next.
