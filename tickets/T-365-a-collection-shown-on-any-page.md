---
id: T-365
name: 'A collection shown on any page'
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2027-01-02
completed:
related: [T-315, T-316, T-364]
---

A proposal, to go through with the owner together with T-364, before any code.

## Who it's for and the problem

Page builders. A collection shows only at its own address, so a home page can't show the latest news, nor an
About page the team's pages. Today the links are typed by hand and go out of date.

## What it should do

- A page builder puts the cards on any page and says which collection they show, by name. On a collection page
  they show the one it's for (T-364).
- It's the same component and the same data as a collection page's, with nothing of its own besides naming the
  collection.
- The page is drawn again when that collection, or a page in it, changes.

## To settle

- How a named collection is written in a setting, and what it says when the collection is renamed,
  unpublished or deleted. Saved data refuses a change that takes away what a page uses (T-316).
- Whether it takes a number (the latest three) and an order.
- Whether the editor offers the collections to pick from, or it's typed (T-315's "address" hint is alike).
- Whether a page frame can hold one. Frames draw only from the site's code, themes and saved data
  today (docs/sites.md, "Its page frames").
