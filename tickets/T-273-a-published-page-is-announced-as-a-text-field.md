---
id: T-273
name: 'A published page is announced as a text field'
epic: Editor
type: bug
state: done
priority:
created: 2026-12-27
completed: 2026-12-27
related: [T-255]
---

## What happens

A screen reader announces a published page's content as a text field with no name, so a visitor may think it's
for typing in. TipTap gives every editor `role="textbox"`, one that can't be edited too, and a published page is
drawn by one (`client/src/components/PageContent.vue`). It's on every published page, and in the sheet a
collection opens a page in. Found in the browser's accessibility tree, in Chrome and Playwright's WebKit
(2026-12-27); not tried with a real screen reader.

The page's editor, the code view and the Style box in the Attributes panel have the role rightly, but no name
either, which ARIA requires of a text field.

## What should happen

A published page is read as the page's own content, with no field around it: its box has the role `none`, ARIA's
way to say a box means nothing. Not `article`, which is a piece that stands on its own, as many pages aren't. The
editor's fields are named "Page content", "Code view" and "Style", and say they take many lines
(`aria-multiline`), as ARIA counts a text field as one line otherwise.

## How to see it

Open a published page and look at the element round its content in Chrome's Accessibility panel.
