---
id: T-277
name: "A browser's translation leaves a page's content as it is"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-273]
---

## What happens

ProseMirror marks all it draws `translate="no"`, a published page's content too
(`client/src/components/PageContent.vue`). A visitor who has their browser translate a page gets the site's header
and footer translated and the page itself left as it was. Read from the page's HTML (2026-12-27); not tried with a
browser's translation.

## What should happen

A published page's content can be translated: `translate: 'yes'` in its `editorProps.attributes`, which
ProseMirror takes over its own.

An icon is its name written as text ("aspect_ratio"), so a translated name would no longer draw it. Icons are to be
marked `translate="no"` first, in a page and in the app (`client/src/components/ui/MaterialIcon.vue`): the app's
have no mark today, so they may break already. Code in a page shouldn't be translated either.

In the editor the page keeps ProseMirror's `translate="no"`: what a browser translated there could be saved.

## How to see it

Open a published page in Chrome and translate it from the page's right-click menu.
