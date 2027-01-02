---
id: T-364
name: 'Collection pages are made in the editor'
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2027-01-02
completed:
related: [T-003, T-279, T-300, T-316, T-365, T-367, T-368]
---

The design is agreed with the owner (2027-01-02), together with T-365's. Next is a plan of both, and its review, before any
code.

## Who it's for and the problem

Site owners and page builders. A collection's page (`/c/<slug>`) is a view fixed in code (`CollectionView`): a
heading, a grid of cards, and a side panel that opens a card's page. A collection has only a name, an
address and whether it's published, so nobody can add an introduction, lay the cards out another way, or
choose its page frame: it's always in the default. Everything else a visitor sees is now a page made in the
editor, page frames included (T-300).

## What it should do

- **A collection page is a page made in the editor.** It's the content, and sits in a page frame as any page does.
- **It's given the collection it's shown for,** its name and its pages, written as saved data is:
  `<page-cards pages="{{_thisCollection.pages}}">`, and `{{_thisCollection.name}}` in a heading.
- **There's a default one, and a collection can choose another,** as a page chooses its frame.
- **The fixed view goes,** with no second way to show a collection left behind.

## Decided (owner, 2027-01-02)

### How a page gets its data, and when it's redrawn

- **A collection is another kind of data a page names in `{{…}}`.** The server looks up only what the page and its frame
  name, from the uses recorded at each save (T-316), and sends it with the page. A new kind of data later is one new
  lookup. Only collections are built now.
- **A component is given a plain list** and never knows it came from a collection (T-003).
- **One rule for every page: it's redrawn when anything it was given changed.** One fingerprint covers the saved data,
  whole as today, and what was looked up. The collections' own drawings, tables and check go.
- **What's in the list for each page:** its name, address, picture and the date it was first published. Not its words,
  which would make each list heavy and redraw it at every edit.
- **Order: newest first, by when a page was first published.** That's a new date to store, set once, which
  editing or publishing again doesn't change; pages already published start with the date they were made. Today it's by
  last edit, so a typo put right moves a page to the top. The admin's Pages list stays by last edit.
- **Accepted costs:** a changed page is served without its ready drawing until an admin's browser has redrawn it, usually
  seconds, and now that can be the home page or every page in a frame; and the whole list is sent though
  the cards show three.

### Choosing and editing a collection's page

- **The choice is on the Tags page:** each tag has "Shown in", the default or another collection page, and the default is
  chosen once at the top. There's no new admin page.
- **Nothing marks a page as a collection page but its use of `{{_thisCollection…}}`.** It's in the Pages list with the rest,
  and is edited the same way. Every site starts with a default one. One in use can't be deleted, nor lose its last
  `{{_thisCollection…}}`.
- **The editor's "⋮" has "Preview with",** a list of the collections, on a page that uses `{{_thisCollection…}}`. It
  starts on the first published one and is never saved with the page. Edit on `/c/recipes` opens the page with
  Recipes picked.
- **With no data, what shows is up to the component,** which gets an empty list. The platform adds nothing.
- **An admin sees what's on any page, the floating Edit.** "New page" moves to the tag's "⋮" on the Tags page and still
  adds the tag. Manage and the "Not published" line go.
- **Two parts are made shared:** one control to choose a page or the default (a page's frame, a tag's page, the default
  itself), and one "⋮" menu for anything with a name and an address (Pages, Page frames, Tags), to which each list adds
  its own. No wider clean-up.

### Names

- **`_siteCollections`** is any collection, by its address, and **`_thisCollection`** the one a page is shown for.
- **The platform's data names start with an underscore, and an admin's can't,** so the two never meet and nothing has to
  handle a clash. It replaces T-316's rule (a capital in the platform's, none in an admin's), as a restriction belongs on the platform
  and not on the person using it.
- **The platform's three there now change once:** `_siteTitle`, `_mainMenu` and `_siteLogo` (T-367). The update changes them in
  pages; a site's own code is changed by hand (Somefreq's nav and footer use two, and its `seed.sql`).
- **An admin gives an entry any name, spaces too,** and its written name is made from it by the rule page and collection
  addresses have: "Opening hours" is written `{{opening-hours}}`. It can be changed as the entry is made. Entries there
  now keep the names they have.

## How it works today

- **The side panel:** a click on a card puts `?open=<slug>` in the address (`useOpenItem`) and the page slides in
  (`StackableSheet`), so Back closes it and a copied link opens it again. The card is still a link to the page's own
  address. It's on for every collection, and the code calls it a trial.
- **Drawn ahead of time:** a collection has its own drawings, tables and "is it current" check
  (`collection_drawings`, a fingerprint of its reads), beside the pages'.
- **`collection_entries`** is a table nothing reads or writes.

## Told to the owner, to confirm with the plan

- At its own address a collection page has no collection, so it shows with gaps if it's published. It starts
  unpublished, and collections still use it.
- A change to a collection page changes every collection shown in it.
- The names of the cards' settings (T-365).

## Found when deciding

WordPress's Query Loop block shows the list of the page it's on or a chosen one, and Webflow has Collection pages and
Collection lists: the same split as `_thisCollection` and `_siteCollections`. Read in search results, not their docs.
