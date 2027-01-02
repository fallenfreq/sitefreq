---
id: T-365
name: 'A collection shown on any page'
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2027-01-02
completed:
related: [T-316, T-364, T-368]
---

The design is agreed with the owner (2027-01-02), together with T-364's, which has how the data reaches a page and when it's
redrawn.

## Who it's for and the problem

Page builders. A collection shows only at its own address, so a home page can't show the latest news, nor an
About page the team's pages. Today the links are typed by hand and go out of date.

## What it should do

- **A page builder puts the cards on any page** and says which collection they show:
  `<page-cards pages="{{_siteCollections.news.pages}}">`. On a collection page they show the one it's for (T-364).
- **It's the same component and the same data as a collection page's,** with nothing of its own.

## Decided (owner, 2027-01-02)

- **A collection that pages name can't be deleted or have its address changed:** it's refused, naming the pages, as saved
  data refuses a change that takes away what a page uses (T-316). A new name is fine, and redraws them. Unpublished, it
  gives an empty list until it's published again. This is the rule for now.
- **How many show is a setting of the cards** ("Show at most"), all when it's empty. The data stays one list, and there's
  one order (T-364). An order to choose could come later.
- **The cards show a picture and a name, as today.** The date is there for a site's own component. With no pages, and to
  fill the last row, the default cards keep their "Coming Soon!" ones.
- **The side panel is part of the cards,** not of the page or the site: "Open in a side panel" is their setting, off until
  it's turned on. What a click does is each component's own to decide.
- **The cards open only pages in their own list,** and a card on a page that's already in a panel goes to its page, or a
  story that lists itself would open in itself for ever. Accepted: a page in two groups of cards on one page opens in
  both, and Back closes both.
- **In the editor the panel stays shut:** the cards are one piece there, and a press selects them.
- **A page frame can show a collection, by its name only.** `{{_thisCollection…}}` in one is a problem, as most pages have no
  collection. Accepted: a change to the collection redraws every page in the frame.
- **The collection is typed, with the list `{{` brings up** (T-368). The cards work without it.

## What changes for Somefreq

Its collections open in the panel today. They go to the page until the setting is turned on in its collection page.
