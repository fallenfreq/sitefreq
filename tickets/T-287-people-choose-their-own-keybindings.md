---
id: T-287
name: 'People choose their own keybindings'
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-176, T-243, T-254]
---

## Who it's for and the problem

Anyone who writes in the editor. Its keybindings are fixed: someone who wants other keys for Quote, or
keys for something that has none, can't have them. Only a site's developer can add a keybinding, in
code (`addKeybinding`, docs/sites.md, "Its keybindings"), and it applies to everyone.

## What it should do

A page where a keybinding is set by choosing an action and pressing its keys (the owner's idea,
2026-12-28; T-176 left the page out).

**First, the actions to choose from.** There's no list of them today:

- `client/src/config/platformKeybindings.ts` has the names and keys, but not what each does: that's
  in TipTap's extensions, and Save's is in the editor's top bar.
- The toolbar's buttons and the slash menu each have their own list, with what each entry does
  written in it. Much of it has no keys.

So the first step is one list of named actions, each with what it does and its default keys. The
page reads it, and a site could add its own actions to it.

**Then the page,** which shows a clash as T-176 agreed: the new keybinding wins, and whoever set it is
told what it takes over and can change it, remove it or keep it.

## Questions when picked up

- Who sets them: each person for themselves, the site's admin for everyone, or both, as with themes
  (T-243)?
- Where they're kept: the browser, or the account so they follow a person to another computer?
- When a person's keybinding and one the site's developer added are on the same keys, which wins?
- Whether the toolbar and the slash menu should read the same list of actions, or keep their own.
