---
id: T-273
name: 'A published page is announced as a text field'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-255]
---

## What happens

A screen reader announces a published page's content as a text field with no name, so a visitor may think it's
for typing in. TipTap gives every editor `role="textbox"`, one that can't be edited too, and a published page is
drawn by one (`client/src/components/PageContent.vue`). It's on every published page, and in the sheet a
collection opens a page in. Found in the browser's accessibility tree, in Chrome and Playwright's WebKit
(2026-12-27); not tried with a real screen reader.

The page's editor and the code view have the role rightly, but no name either.

## What should happen

A published page is read as the page's own content, with no field around it. In the editor, the page and the code
view are text fields with names.

TipTap takes a role from `editorProps.attributes` over its own. Which one a page's content should have, if any,
is to be settled against ARIA first.

## How to see it

Open a published page and look at the element round its content in Chrome's Accessibility panel.
