---
id: T-368
name: 'Typing {{ lists the data to pick from, wherever it can be written'
epic: Editor
type: feature
state: unstarted
priority:
created: 2027-01-02
completed:
related: [T-003, T-315, T-316, T-364, T-365]
---

## Who it's for and the problem

Page builders. The site's data is written `{{company.phone}}` (T-316), in a sentence, a link's address, a component's
setting (T-003) and the code view. Typing `{{` in a sentence lists the data to pick from. Everywhere else its
name has to be remembered and typed in full, and collections make the names longer:
`{{_siteCollections.latest-news.pages}}` (T-364, T-365).

## What it should do

- **Typing `{{` brings up the list wherever `{{…}}` can be written,** the same list each time: in a sentence, as now, in
  a link's address, in a component's setting in the Attributes panel, and in the code view. A place that takes it later
  gets the list too, with nothing of its own.
- **Typing on narrows it,** and picking one writes the rest, with the closing `}}`.
- **It offers what fits there:** a text or a number in a sentence or an address, as now, and in a setting what that
  setting takes, so the cards (T-365) offer lists of pages and a progress bar's value offers numbers.
- **It offers every kind of data:** the entries on the Data page, the platform's own, and collections once T-364 brings
  them.
- **It's offered on every page alike.** Nothing marks a page as the kind that may use a piece of data.
- **It works by keyboard, on a phone and with a screen reader,** as the list in a sentence does.
- **Typing a name in full still works,** and one that isn't there is a problem, as now.

## Decided (owner, 2027-01-02)

- **A list as you type, not a button beside each setting:** one way, the same wherever `{{` is typed.

## How it works today

- The list in a sentence is TipTap's Suggestion (`client/src/editor/savedData/savedData.ts`), drawn by the slash menu's
  own list (`SlashCommands.vue`). It shows at most seven.
- The code view and the box for a setting's list or group (`CodeBox.vue`) are TipTap editors too, so they may take the same
  one. A link's address and a setting's text are ordinary text boxes, which it doesn't work in. None of this is tried.
- What each setting takes is known to the editor, which marks a value that doesn't fit (`componentSettings/`).

## To settle

- A number, a choice or a tick box has nowhere to type `{{`: today its data is written in the code view.
- In the code view, whether the list knows which setting the cursor is in, or offers everything.
