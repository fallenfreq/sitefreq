---
id: T-309
name: "A page's old address after its slug changes"
epic: 'Split: site from platform'
type: feature
state: done
priority:
created: 2026-12-28
completed: 2026-12-30
related: [T-303]
---

## Who it's for and the problem

Site owners and their visitors. When a page's slug changes, its old address names nothing: links to
it, and search engines' copies of it, find no page. The slug prompt warns that changing it breaks
existing links. Left out of T-303 (owner, 2026-12-28).

## What it should do

A page's old address moves for good (301) to its new one, as WordPress keeps a post's old slugs.

## Agreed (owner, 2026-12-30)

- **Automatic, with no choice:** a published page's slug change keeps its old address, which moves for
  good (301) to wherever the page is now. Wix does so; Shopify and Webflow ask with a box ticked by
  default that their guides say to leave ticked; Ghost and Squarespace leave it to the owner, by hand.
- **A page at the address wins:** a page that takes an old address, the same page moving back
  included, removes that redirect, rather than hiding it (as WordPress fixed in its ticket 35031).
  A slug made from a new page's name skips old addresses, as it skips slugs in use: a new draft
  doesn't take a live redirect unasked; a slug chosen in the slug prompt does.
- **No chains:** an old address names its page, not the next address, so a page renamed twice sends
  both old ones straight to where it is now. A deleted page's old addresses go with it.
- **No list for the admin yet:** nothing found needs one; Wix and Shopify have one, if a need comes.
- The slug prompt says the old address will lead here, in place of its warning.

## Live

Live on Somefreq as Sitefreq 0.7.2 (2026-12-30): its migration 20261230151028_page_old_addresses applied first.
