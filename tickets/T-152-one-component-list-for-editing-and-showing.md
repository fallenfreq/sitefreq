---
id: T-152
name: 'One component list for editing and showing pages'
epic: 'Split: site from platform'
type: feature
state: done
priority:
created: 2026-12-12
completed: 2026-12-12
related: [T-153, T-158, T-003, T-112]
---

## Who it's for and the problem

A site will add its own page components beside the platform's. Today every user of the list
takes the platform's `editorComponents` when its file loads, so a component added later would
reach some parts of the editor and not others:

- the editor's and the page's blocks (`registerCustomNodes.ts`, through `getContentExtensions()`,
  which `TiptapEditor.vue` and `PageContent.vue` both use)
- the slash menu (`editor/extensions/commands/suggestion.ts`)
- which blocks keep their class, style and id (`editor/extensions/allowAttributesExtension.ts`)
- a block's name in the node path and the toolbar (`utils/editor/nodeRegistry.ts`, read by
  `NodePath.vue`, the toolbar's item lists and `editorUtils.ts`)

## What it should do

The platform's components and the site's are joined once, at startup (T-153), platform first,
then the site's in its order. A UUID or HTML alias used twice is an error, never an override. An
alias holds a hyphen, as HTML's own custom tags must: no tag of HTML's has one, so a component is
never read back as a built-in block (`div`, `table`).
The four users above take that one list instead of the file-load copy, through the app's context
or plain arguments: ordinary wiring, not a plugin system. Each editor and page builds fresh
blocks from it, keeping its own options.

A component's UUID is its name in saved JSON and its alias its tag in saved HTML, so both stay as
they are. The layout controls in `nodeClassTokens.ts` keep their platform UUIDs. The navbar isn't
a page component and isn't in the list.

Done when quick tests show a component added from outside the platform's list keeping its
settings, class, style and id through a page saved and reopened as JSON; a repeated UUID or alias,
or an alias without a hyphen, fails clearly; no added components leaves today's set; and the
editor's checks pass for the platform's components. The same component in the app (the slash
menu, its name, HTML reopening, the page) needs a site that adds one: T-158's test site checks it.

T-003 ("A component's settings come from its own types, and can be a list") later changes where a definition comes
from, and T-112 is part of it; this ticket keeps today's definition shape.
