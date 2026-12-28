---
id: T-254
name: Quote's key makes text bold
epic: Editor
type: bug
state: done
priority:
created: 2026-12-26
completed: 2026-12-28
related: [T-083, T-176, T-287]
---

## What happens

In the editor, Ctrl+Shift+B (Cmd+Shift+B on a Mac) makes text bold. TipTap gives those keys to both
Quote (`Mod-Shift-b`) and Bold (`Mod-B`, a capital, so with Shift), and Bold gets them first. So no
keys make a quote. It's our order: the later of two extensions gets the keys, TipTap's StarterKit has
Bold then Quote, and T-083 (2026-12-17) listed Bold again after Quote.

## What should happen

They make a quote, as TipTap means them to; Ctrl+B still makes text bold, with Caps Lock on too. The
list of the platform's keybindings then has them under Quote
(`client/src/config/platformKeybindings.ts`).

## How to see it

Select a paragraph's text in the editor and press Ctrl+Shift+B, or Cmd+Shift+B on a Mac (seen in
Chrome on a Mac).

## Built, 2026-12-28

Bold comes before Quote in the editor's extensions again. In a list item, which can't start with a
quote, the keys do nothing, as the toolbar's button does; TipTap's own would make the text bold there.
Choosing your own keybindings is T-287.
