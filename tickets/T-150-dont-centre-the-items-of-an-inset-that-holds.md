---
id: T-150
name: "Don't centre the items of an inset that holds a page"
epic: For the docs
type: chore
state: unstarted
priority:
created: 2026-10-02
completed:
related: []
---

Examples worth keeping for page builders and component makers:

**Don't centre the items of an inset that holds a page.** The page shrinks to its margins
(48px). Centre the other items in a layout of their own; `page-content` is TipTap's mount box:

```html
<!-- The page is 48px wide -->
<div class="sl-inset sl-align-x-center">
	<h1>A title</h1>
	<div class="page-content">…</div>
</div>

<!-- The title is centred, the page full width -->
<div class="sl-inset">
	<div class="sl-stack sl-align-x-center"><h1>A title</h1></div>
	<div class="page-content">…</div>
</div>
```
