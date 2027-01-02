---
id: T-364
name: 'Collection pages are made in the editor'
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2027-01-02
completed:
related: [T-003, T-279, T-300, T-315, T-316, T-363, T-365]
---

The direction is the owner's (2027-01-02). The rest is a proposal, to go through together before any code.

## Who it's for and the problem

Site owners and page builders. A collection's page (`/c/<slug>`) is a view fixed in code (`CollectionView`): a
heading, a grid of cards, and a side panel that opens a card's page. A collection has only a name, an
address and whether it's published, so nobody can add an introduction, lay the cards out another way, or
choose its page frame: it's always in the default. Everything else a visitor sees is now a page made in the
editor, page frames included (T-300).

## What it should do

- **A collection page is a page made in the editor.** It's the content, and sits in a page frame as any page
  does.
- **There's a default one, and a collection can choose another,** as a page chooses its frame.
- **The page is given the collection it's shown for,** its name and its pages, written as saved data is:
  `<page-cards pages="{{collection.pages}}">`, and `{{collection.name}}` in a heading. The component takes
  a list and never knows it came from a collection (T-003).
- **A collection isn't on the Data page,** as it's made and changed elsewhere.
- **The side panel is a setting of the cards:** a card opens its page, or opens it in the panel.
- **The fixed view goes,** with no second way to show a collection left behind.

## How it works today

- **The side panel:** a click on a card puts `?open=<slug>` in the address (`useOpenItem`) and the page slides in
  (`StackableSheet`), so Back closes it and a copied link opens it again. The card is still a link to the page's own
  address. It's on for every collection, and the code calls it a trial.
- **Drawn ahead of time:** a collection has its own drawings, tables and "is it current" check
  (`collection_drawings`, a fingerprint of its reads), beside the pages'.
- **`collection_entries`** is a table nothing reads or writes.

## To settle

- **How the collection's data reaches the page.** Saved data goes out whole with every page, at most
  100,000 bytes together (T-316), so collections can't be entries there: a page is sent only those it uses.
- **When a page is drawn again.** Today a page's drawing depends on its own content, its frame, the themes and the saved
  data. One that shows a collection also depends on the collection and each page in it. Best is one way for both
  kinds of page, in place of the collections' own.
- **The names.** `collection` could meet an entry an admin has made: theirs are lower case, and the platform's
  have a capital in them so the two never meet (T-316). `page-cards` is new too.
- **Whether any page can be a collection page, or only marked ones,** as `frame-page` marks a frame. What one shows at its
  own address, and in the editor, where there's no collection yet.
- **What's in the list for each page:** today its name, address and picture.
- **The admin's buttons** on today's view (New page, Manage) and its "Not published" line; and an Edit
  button for a page open in the side panel, which has none.
- **The cards that say "Coming Soon!"** to fill the last row: kept, or a setting.

## Check first

How WordPress (archive templates with the Query Loop block) and Webflow (Collection pages and Collection
lists) split these, from their docs.
