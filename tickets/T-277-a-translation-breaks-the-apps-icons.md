---
id: T-277
name: "A browser's translation breaks the app's icons"
epic: Editor
type: bug
state: done
priority:
created: 2026-12-27
completed: 2026-12-27
related: [T-278]
---

## What happens

An icon is its name written as text, which the icon font draws as the icon. A browser's translation
translated the names of the app's icons, in the header, the nav and the dark mode switch: tried on live
in Chrome, English to French (2026-12-27), `expand_more` became "développer_plus", `light_mode` "mode
clair", and the nav's arrows drew as broken glyphs. A nav link's text took in its icon's name too
("view_comfyImage de marque").

## What should happen

A translation leaves an icon's name as it is: each of the app's icons is marked `translate="no"`
(`client/src/components/ui/MaterialIcon.vue`), as are the Themes page's samples of them.

A page's own content isn't translated at all yet: T-278.

## How to see it

Open a published page in Chrome and translate it to another language (the address bar's translate
button, or the ⋮ menu's Translate): the icons stay icons.
