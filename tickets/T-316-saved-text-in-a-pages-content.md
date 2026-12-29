---
id: T-316
name: "Saved text in a page's content"
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-29
completed:
related: [T-279, T-304, T-315]
---

## Who it's for and the problem

Site owners and page builders. A company's name, phone number or address is typed on many pages, so a
change means finding and editing each one. The owner's idea (2026-12-29).

## What it should do

- An admin adds entries of their own on the Data page (T-304), such as "Company details" with a name
  and a phone number.
- In the editor, one of an entry's texts is put in a sentence as one piece, as an icon is. It shows the
  real words, and changing the entry changes every page.
- The page keeps which entry and which of its texts, by an ID that never changes, not the words, so
  renaming an entry breaks nothing.
- An entry that pages use can't be deleted; the message names the pages.

Comes after T-304. It adds to the saved page format, which is hard to take back.

## Questions when picked up

- How it's written in a page's HTML (the code view), and what it's called there.
- Changing an entry redraws every page drawn ahead of time (T-279), or only those using it.
- What an entry made by an admin may hold before a component says what it takes: named texts only?
