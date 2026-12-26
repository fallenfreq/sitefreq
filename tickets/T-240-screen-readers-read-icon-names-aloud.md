---
id: T-240
name: 'Screen readers read icon names aloud'
epic: Small clean-ups
type: bug
state: unstarted
priority:
created: 2026-12-26
completed:
related: [T-230]
---

**Who it's for and the problem.** People using a screen reader. An icon is drawn from its name as
text (Material Symbols' ligatures), and nothing hides that text from screen readers, so a menu row
or link with an icon is read with the icon's name first: "description Pages", "sell Tags",
"palette Themes" in the admin nav, and the same in the site nav's menus. Found writing T-230's
checks (2026-12-26), which match a link by the words at the end of its name because of it.

**What it should do.** An icon beside words is hidden from screen readers; an icon alone keeps a
name of its own (its button's `aria-label`, as icon-only nav items have now). The checks then match
links by their whole name.
