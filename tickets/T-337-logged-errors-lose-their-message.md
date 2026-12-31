---
id: T-337
name: Errors written to the logs lose their own message
epic: Small clean-ups
type: bug
state: done
priority:
created: 2026-12-30
completed: 2026-12-31
related: [T-301, T-332]
---

## What happens

A server fault logged with its error, as `console.error("A public page's reads failed:", error)`
does (`api/src/server/appPage.ts`), reaches Cloudflare's Workers Logs with the platform's text and
the code location only: Somefreq's entry of 2026-12-29 21:49 UTC (`GET /`, version 6d792413) reads "A public
page's reads failed: at index.js:29778:13 …", with no line saying what failed. The cause isn't
measured: Cloudflare's handling of an error given as a second argument, or the error itself (its
`stack` without its usual first line).

## What should happen

An admin reading the logs (Cloudflare's dashboard, or T-332's Logs page) sees what failed: the
error's own message, and its location.

## How to see it

Cloudflare dashboard, Workers & Pages, somefreq, Logs, 2026-12-29 around 21:49 UTC, level error;
or T-332's trial query (`$metadata.message` of that event). Measure first: log a known error on
staging both ways (as the second argument, and as its message and stack written out) and read what
arrives, before changing the platform's log calls.

## Found (2026-12-31)

Measured with a throwaway Worker in Somefreq's account, read back through the logs query: an Error
given to `console.error`, alone or after text, is stored as its location lines only; its name,
message and `cause` are nowhere in the event (Cloudflare's changelog of 2026-08-24 says otherwise).
An Error inside a details object is dropped whole. Text is kept whole, stack included. So the server
logs a thrown value as text, through one function that also keeps a failed query's values out:
tRPC's wrapper copies the query's message and stack, values and all, which only Cloudflare's loss
had kept out of the logs. The sign-in logs, which wrote a failure's message alone, now carry its
location too (new), as there's one way to log a thrown value.
