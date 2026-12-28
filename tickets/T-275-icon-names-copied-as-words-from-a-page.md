---
id: T-275
name: 'Icon names are copied as words from a whole published page'
epic: Editor
type: bug
state: done
priority:
created: 2026-12-27
completed: 2026-12-28
related: [T-255, T-270, T-278]
---

## What happens

Select all on a published page, copy, and paste as plain text: each icon comes as its name in the icon font, so
"Press ⚙ or ⚡ now", with icons there, is pasted as "Press settings or bolt now". Inside the page's content, a copy gives an
icon's own name (its `aria-label`), or nothing when it has none.

A selection that reaches outside the page's content is the browser's to copy, as ProseMirror would copy what was
selected before (`client/src/components/PageContent.vue`), and the browser doesn't know an icon from words. A
triple click on the page's last line reaches outside it too. In Chrome and Playwright's WebKit (2026-12-27).

The check "a page selected whole after a word or an icon in it is copied whole" (`client/e2e/app.spec.ts`) takes
any words where the icons are, so it doesn't show this.

## What should happen

The same as a copy inside the page: an icon's own name, or nothing. The check then says exactly what's pasted.

Closed as it is (owner, 2026-12-28): copying from a published page is left to the browser (T-278), which doesn't know
an icon from words.
