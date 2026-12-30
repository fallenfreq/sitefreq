---
id: T-316
name: "Saved data in a page's content"
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-29
completed:
related: [T-279, T-300, T-304, T-315]
---

## Who it's for and the problem

Site owners and page builders. A company's name, phone number or address is typed on many pages, so a
change means finding and editing each one. The owner's idea (2026-12-29).

It's for data several things use, or that's best changed in one place. With page frames (T-300), data only
one component uses is typed into that component's settings.

## Decided (owner, 2026-12-29)

- **After page frames (T-300):** they show how a component's settings take data, so that's built once.
  Until then only the title and the menu are shared on Somefreq, and components are given those already.
- **An admin adds entries of their own on the Data page** (T-304), beside Site title and Main menu. An entry
  is any JSON; plain text is JSON too, typed in a plain text box as the title is.
- **It's written `{{data.company.phone}}`,** the same wherever text is written: in a sentence, and in a
  link's address (`tel:{{data.company.phone}}`), so the words and the number dialled change together. Nothing
  makes a link by itself.
- **A path or a whole entry.** A sentence or an address takes a path that ends in text or a number. A
  component's setting can take a whole object or list (`{{data.mainMenu}}`).
- **`data.` comes first,** as a frame will probably want others (`{{page.name}}`).
- **No schemas for an admin to write.** A component says what its settings take, and data given to one is
  checked by that. A save that takes away a value pages use is refused, and so is deleting its entry; the
  message names the pages.

## Questions when picked up

- In the editor, does a sentence show the real words as one piece, as an icon is, and how is that kept in
  the saved page? The code view shows what's written above.
- What a visitor and the editor show for a value that isn't there (pasted from another site).
- Whether a path can go into a list by number: a list's order changes, so probably not.
- `{{…}}` meant as plain text, as in code.
- Changing an entry redraws every page drawn ahead of time, as the title does, or only those using it. A
  page drawn is one or two of Cloudflare's 1,000 free storage writes a day.
- Every entry is in the source of every page, so anyone can read it: the Data page says so.
