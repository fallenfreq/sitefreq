---
id: T-254
name: Quote's key makes text bold
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-26
completed:
related: [T-176]
---

## What happens

In the editor, Ctrl+Shift+B (Cmd+Shift+B on a Mac) makes text bold. TipTap gives those keys to both
Quote (`Mod-Shift-b`) and Bold (`Mod-B`, a capital, so with Shift), and Bold gets them first. So no
keys make a quote.

## What should happen

They make a quote, as TipTap means them to; Ctrl+B still makes text bold, with Caps Lock on too. The
list of the platform's keybindings then has them under Quote
(`client/src/config/platformKeybindings.ts`).

## How to see it

Select a paragraph's text in the editor and press Ctrl+Shift+B, or Cmd+Shift+B on a Mac (seen in
Chrome on a Mac).
