---
id: T-304
name: "The menu and the site's title are set without code"
epic: 'Split: setting up a site'
type: feature
state: done
priority:
created: 2026-12-28
completed: 2026-12-29
related: [T-155, T-163, T-279, T-300, T-315, T-316, T-317]
---

## Who it's for and the problem

Site owners who don't write code. The menu and the site's title are in the site's code (its
`navigation` and `title` settings), so an owner can publish a page but can't put it in the menu, or
name their own site. The root README, "Who it's for", says no part of running a site needs code.

## Decided (owner, 2026-12-29)

- **Saved data any component can use, not a menu feature.** An entry is plain data, saved as JSON and
  given to a component as an object; the component decides what it means (a link, an icon). The nav is
  the first to use one. The owner doesn't want navs to be a special thing, as they are in WordPress.
- **An admin page, Data, with two entries to start with:** Site title and Main menu. No new entries can
  be made yet, as nothing could use one.
- **The menu is edited as JSON,** coloured, and tidied as it's saved. The title is a plain text box.
  A form for the same data is T-315, also for the MVP: until then the menu still asks for JSON.
- **JSON, not YAML:** YAML's spacing carries meaning, and it can read plain text as something else;
  theme files are JSON already.
- **Checked as it's saved** against what the nav says it takes, and refused with the place and the
  reason ("Item 2 has no title"), so a mistake never reaches the header.
- **Groups go one level deep,** as the nav draws. A group is a heading that opens its links and has no
  address of its own.
- **The title leaves the site's code:** with two places to set it, one would do nothing.
- **A site's own nav can use the same entry,** so Somefreq keeps its look with its menu in Data.
- **The template (test-site) has no nav of its own,** and the platform's standard header gets the dark
  mode switch, which only a site's own nav or footer could show.

This changes two earlier decisions: that a menu is never a database setting (T-155), and that the
header and footer are never drawn from database rows (T-279, T-300). Each page drawn ahead of time now
records the title and menu it was drawn with, as it does the themes.

Saving on the Data page uses the page editor's own rules, shared first (T-317).

## Not in it

Saved text in a page's content is T-316. A logo, and editing the footer, are later (T-300).
