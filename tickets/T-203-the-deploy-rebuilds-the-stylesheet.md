---
id: T-203
name: 'A deploy from a push rebuilds the stylesheet'
epic: 'Split: safe setup and themes'
type: idea
state: unstarted
priority:
created: 2026-12-19
completed:
related: [T-162, T-163, T-201]
---

The stored stylesheet carries a stamp of the code that built it, and a deploy brings new code
(T-201). A site updated on its owner's machine stores the new one as an update step (T-162). A
site deployed by Cloudflare from a push (Somefreq) has no such step: Cloudflare's build token has
no D1 permission. So visitors get the previous release's stylesheet until an admin next opens the
site signed in, however long that is. Fine for now, as the owner opens the site after a push
(owner, 2026-12-19), but worth looking at again.

Two ways the review found (T-201's review 1, item 4): a stamp both builds agree on, such as the
commit, so a command run after the push counts; or the build's deploy command rebuilding it with a
D1 token kept as a build secret. Both need checking against how site owners deploy by then
(T-162, T-163).
