---
id: T-335
name: "A second nav on a page has the first one's name"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-30
completed:
related: [T-003]
---

## Who it's for and the problem

People who use a screen reader. A page can have a second `site-nav` with a menu of its own (T-003), such as one in the
footer, and both are announced as "Main", so the list of a page's navs doesn't tell them apart.

## What it should do

- A page builder can name a nav, and one with no name of its own stays "Main".

`SiteNav` has a `label` that does this, which `site-nav` doesn't offer as a setting. Its name is the owner's to agree.
