---
id: T-156
name: "Plain defaults where the platform shows Somefreq's brand"
epic: 'Split: site from platform'
type: feature
state: unstarted
priority:
created: 2026-12-12
completed:
related: [T-153, T-157]
---

## Who it's for and the problem

A new site would show Somefreq's name and logo in places the platform draws:

- `BasicFooter.vue` says "© somefreq" and links to the owner's GitHub.
- `BasicCard.vue`, which the platform's collection grid uses, shows Somefreq's moth logo when a
  card has no picture. The plan didn't list this one.
- `client/index.html` has the title "somefreq" and Somefreq's favicon.

## What it should do

The platform gets plain shared defaults: a brand that is the site's `title` as text, and a footer
with nothing site-specific (T-153). Somefreq's footer, moth brand and favicon become Somefreq's
(T-157). A card with no picture shows a placeholder that names no site: the picture is the
page's content, not the site's branding. The tab title and favicon come from the site.

This ticket adds the `brand` and `footer` settings with their defaults (T-153). The frame around
every page (navbar, page, footer) is expected to become a page container later, so they stay
plain slots in the shell, with nothing built on them.

Startup sets the tab title from `title` (T-153). Until the script runs, the tab shows the title
in the site's `index.html`, so a site writes its title there too: an accepted limit, not worth a
build step.

Done when no platform file names Somefreq or draws its logo, and Somefreq looks as now.
