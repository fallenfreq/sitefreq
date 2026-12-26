---
id: T-256
name: 'A check of the Themes page fails now and then'
epic: Small clean-ups
type: bug
state: done
priority:
created: 2026-12-26
completed: 2026-12-26
related: [T-228, T-238]
---

## What happens

"a theme picked somewhere else meanwhile is never published over" (`client/e2e/themesPage.spec.ts`)
sometimes fails in Safari's engine: it waits for Publish to be enabled, has the site's themes change
somewhere else, then presses Publish, which is disabled by then and stays so until the check runs out
of time. On main at 1d0cc9af, with the test theme, 5 of 40 runs failed (2026-12-26); Chrome hasn't failed.

## What should happen

It passes every time. First find out why Publish is disabled: if the page takes the other change in by
itself and drops the admin's own without saying so, that's a fault in the page, not in the check.

## How to see it

In `client/`:
`pnpm exec playwright test themesPage -g "never published over" --project "WebKit, test theme" --repeat-each 40`

## What it was

The check, not the page. The bar reads the themes as it shows; when that read came after the other change,
the page had already said so, kept the admin's own change and disabled Publish. The check now waits for the
read, and until the press is over before it looks at what was published: before, it passed with the page made
to publish over the other change.
