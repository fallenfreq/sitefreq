---
id: T-309
name: "A page's old address after its slug changes"
epic: 'Split: site from platform'
type: feature
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-303]
---

## Who it's for and the problem

Site owners and their visitors. When a page's slug changes, its old address names nothing: links to
it, and search engines' copies of it, find no page. The slug prompt warns that changing it breaks
existing links. Left out of T-303 (owner, 2026-12-28).

## What it should do

A page's old address moves for good (301) to its new one, as WordPress keeps a post's old slugs.

## Questions when picked up

- What happens to an old address when another page later takes that slug (the new page wins?).
- Whether the admin sees, and can remove, a page's old addresses.
