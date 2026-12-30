---
id: T-316
name: "Saved data in a page's content"
epic: Editor
type: feature
state: done
priority:
created: 2026-12-29
completed: 2026-12-30
related: [T-003, T-279, T-300, T-304, T-315]
---

## Who it's for and the problem

Site owners and page builders. A company's name, phone number or address is typed on many pages, so a
change means finding and editing each one. The owner's idea (2026-12-29).

It's for data several things use, or that's best changed in one place. With page frames (T-300), data only
one component uses is typed into that component's settings (T-003).

## Decided (owner, 2026-12-29 and 30)

- **An admin adds entries of their own on the Data page** (T-304), beside Site title and Main menu. It's an
  advanced feature: whoever adds one writes its type as well as its value.
- **An entry's type is its own,** a JSON Schema, and its value is JSON, checked against it as it's saved. The
  type names no component, and no component names data: components can come one by one from a store, with no
  place for a type they share. A new entry starts as plain text, edited in a text box as the title is.
- **The platform's two have their types in its code,** as code reads them by name: an admin changes only
  their values.
- **JSON Schema, not a TypeScript type:** the browser and the server can both check it with a small
  library, it can say more ("not empty"), and T-315's form can be made from it. A TypeScript type would need
  its whole compiler in the browser.
- **It's written `{{company.phone}}`,** the same wherever text is written: in a sentence, and in a
  link's address (`tel:{{company.phone}}`). Nothing makes a link by itself. The page is saved with it as
  it's written.
- **A sentence or an address takes a path that ends in text or a number.** Not into a list by number, as a
  list's order changes.
- **No `data.` first,** as every one would have it (2026-12-30). An admin's entry has a lower-case name
  (`opening_hours`) and the platform's a capital in it (`mainMenu`), so one the platform adds, or something a frame
  may want such as the page's name, never meets an admin's.
- **In the editor a sentence shows the real words as one piece,** as an icon is, and typing `{{` offers what
  can go there. The code view shows what's written.
- **`{{…}}` in inline code or a code block is plain text.**
- **A value that isn't there** (pasted from another site) shows as it's written in the editor, marked as a
  problem. A visitor sees nothing in its place, and a link with it in its address is only its words.
- **A save that takes away a value pages use is refused,** and so is deleting its entry; the message names the
  pages.
- **Changing an entry redraws every page drawn ahead of time,** as the title does: a component's code can read
  any entry, so which pages to leave can't be told.
- **Every entry is sent with every page,** so anyone can read it: the Data page says so. Together they're at
  most 100,000 bytes, as a page frame is.

## Not in it

Saved data in a component's setting (`{{mainMenu}}`) is T-003, once settings are read from each component's
own types. A form for an entry is T-315.

## Live

Live on Somefreq as Sitefreq 0.7.2 (2026-12-30): its migration 20261230114027_saved_data_entries applied first. The owner chose the real release before the staging steps, so a page's CPU with 100 KB of entries and `{{siteTitle}}` typed on an Android keyboard weren't tried.
