---
id: T-172
name: 'The map says when Google refuses it, not "Something went wrong"'
epic: Small clean-ups
type: bug
state: done
priority:
created: 2026-12-14
completed: 2026-12-21
related: [T-166]
---

Seen on live 2026-12-14, after T-166's move: with billing off on the Maps key's Google Cloud
project, Google shows "This page can't load Google Maps correctly" and its "For development
purposes only" map, and Somefreq's map also throws
`Cannot read properties of undefined (reading 'AutocompleteSessionToken')` (the place search
makes a session token before the places library has loaded, which it never does), which the app
shows as a "Something went wrong" toast. The same happens locally with the same key, so it isn't
the move; the code is older than T-166.

The map already says when the key isn't set (T-166). When Google refuses the key (billing,
address restrictions: `gm_authFailure` and the loader's errors), it should say so the same way
and not throw.
