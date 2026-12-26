---
id: T-176
name: A keybinding that clashes with another says so
epic: 'Split: site from platform'
type: bug
state: done
priority:
created: 2026-12-14
completed: 2026-12-26
related: [T-160, T-175, T-254]
---

## What happens

`addKeyCombo`, which a site imports, ignores a combo that's already been added: the first function
keeps it, and the only sign is a `console.log`. A site whose shortcut clashes with another (its
own, or one the platform adds later) finds its key does nothing, or does something else.

The platform's own keybindings aren't in that list, so a site's on the same keys runs beside them:
with Ctrl+S added, pressing it in the editor saves the page and runs the site's function too.

## What should happen

Agreed with the owner, 2026-12-26:

- **The site's keybinding wins.** On keys the platform uses, the site's function runs and the
  platform's doesn't.
- **Whoever set it is told,** and chooses: change it, remove it, or acknowledge that it replaces
  the platform's. Once acknowledged, they aren't told again.
- **The word is keybinding:** `addKeyCombo` becomes `addKeybinding`, before other sites use it
  (T-160), and `replacesPlatformKeybinding` acknowledges, naming what's replaced:
  `addKeybinding('Ctrl+S', printPage, { replacesPlatformKeybinding: 'Save' })`.
- **A page for setting keybindings,** when there is one, shows the same state. Not part of this
  ticket.
- The message is on the page while the site is being developed, never shown to visitors: "Ctrl+S now
  runs this site's keybinding instead of Save. Change it, remove it, or mark it as replacing Save."
- As the acknowledgement names what's replaced, a later platform keybinding on the same keys is a
  new clash, and is told.
- Two of the site's own on the same keys stop startup with a message naming them, as its other
  mistakes do (docs/sites.md, "What startup refuses").

## Built, 2026-12-26

As agreed above; how it works for a site is docs/sites.md, "Its keybindings". The list of the
platform's is `client/src/config/platformKeybindings.ts`, held to the editor's own keys by a test.

Approved by the owner the same day, as they came up in the build and its reviews:

- Startup also refuses a keybinding without Ctrl or Cmd (on `/`, Enter or Escape alone, a site's
  would stop typing, or dialogs closing), one with Shift and a symbol (which keys make a symbol
  differs by keyboard, so it would never run on some), and one with a modifier it doesn't know.
- The message ends "or add replacesPlatformKeybinding: 'Save' to it", so it says how to acknowledge.
- Ctrl and Cmd are different keys, so a site's `Ctrl+S` leaves a Mac's Cmd+S as Save.

Found on the way: Quote's key in the editor makes text bold (T-254).

## How to see it

Before the change: call `addKeyCombo` twice with the same combo, and the second function never runs.
