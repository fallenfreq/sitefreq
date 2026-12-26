---
id: T-238
name: "A site's light and dark themes"
epic: 'Split: safe setup and themes'
type: feature
state: started
priority:
created: 2026-12-26
completed:
related: [T-182, T-192, T-232, T-243]
---

## Who it's for and the problem

A site's admin with a theme built on another, as Somefreq's Lilac is built on Root. Turning it on on the
themes page only makes it available: it shows where its class is, and nothing puts its class on the page.
It can't be the main theme either, as a theme built on another needs that one first. So Lilac can be added
and turned on, and the site looks as it did.

There are two things here, which this ticket first mixed: what the site gives everyone, set by an admin, and
what a person picks for themselves (T-243).

## What it should do

Decided by the owner, 2026-12-26:

- **An admin picks the site's light theme and its dark theme on the themes page.** Dark can be none. It's a
  change like the others there: theirs alone until it's published, then everyone's.
- **The dark mode switch changes between those two, and is given no themes.** This takes back what T-182 gave
  it: what the site is drawn in is known before there's a switch, so the first paint and the editor are right
  too, which was that ticket's limit.
- **With no dark theme** visitors see no switch, and the page never goes dark, whatever the device asks for or
  was chosen before. An admin sees a greyed switch that says why, as before.
- **Until a person presses the switch, it's as their device asks**, as before.
- **When one that's picked is turned off**, light goes back to the main theme and dark to none, and the bar says
  so.
- **Somefreq's hidden key stays**, and shows Lilac as the light theme of the one who pressed it.

As others do it: Discourse's admin sets a default light and a default dark palette, and people may pick
others; GitHub has each person pick a day theme and a night theme.

## Plan

- **Which themes can be picked:** the main theme and those built on it. The page is always drawn in the main
  theme, so another theme's child would miss the rules it's built on. The two are never the same theme.
- **Kept as:** light is none while it's the main theme, so it follows when another is made the main one.
- **One rule for what holds** (`enabledList.ts`): `modesThatHold` settles the light one first, none unless it's on
  and built on the main theme; then the dark one, the main theme or one built on it, and none if it's what light
  came to. The page shows and publishes its answer, the build is given it, and the server refuses a publish whose
  picks aren't it. What the admin picked is kept as picked in their changes, so turning a theme off and on again
  gives it back while there are changes.
- **The list and the two picks are one value** (`ThemeChoices`), compared as one, on what holds, wherever the list
  alone was: whether there are changes, whether they're published or somebody else published since, and what the
  preview is drawn from. Picking alone is then a change like any other.
- **Stored** in a table of its own, `mode_themes`: `light` or `dark`, and the theme, which is one that's on. Written
  with the enabled list, in the same design save: taken out before the list and put in after it, as its key
  points there. The migration gives a site with Dark on Dark as its dark theme, where that's built on the main
  theme, so nothing changes for anyone. Until the new code is live, the old can't publish themes (it's refused,
  and nothing is stored): nobody publishes between the two.
- **The stylesheet says which**, beside `--sitefreq-themes-on`: `--sitefreq-light-theme`, always, and
  `--sitefreq-dark-theme` when there is one, by their classes. One that says no light theme is from before this,
  or didn't load, and is taken as Root and Dark were.
- **The page's first script** reads them, and what the browser remembers, so the first paint is right. The page
  wears the class of the one it's in, and none for the main theme. The dark mode store works it out the same
  way, never from the class the script put there, which is none when dark is the main theme.
- **The browser remembers** light or dark once it's chosen, and the key's own light theme, which counts only while
  the site has that theme on, and not as its dark theme. While an admin has unpublished changes, their page is
  drawn in the site's two, or the browser's own light theme would hide what they pick. What T-182 kept is read the same way, but for its dark theme, which was the
  switch's and not the person's.
- **A new site** has Dark as its dark theme.

## Checks

- **API:** the rule, each way a pick can go; a publish stores the picks or nothing; one the rule leaves out is
  refused; the migration on a site with Dark on, and without; what the stylesheet says.
- **Browser:** picking a light and a dark theme shows at once and to the admin alone; publishing sends them; the
  switch changes between them, in the editor by its address too; none, on a device asking for dark and with dark
  chosen before; turning a picked theme off and on; the first paint, with the app stopped.
- **Somefreq:** the key.

## Accepted limits

- Dark turned off, published, and turned on again is no longer the dark theme until it's picked.
- After a rollback to a Sitefreq from before this, themes can't be changed until it's back on this one.

The plan was reviewed by a separate agent before the code (2026-12-26). Taken: the comparisons, the browser's
own light theme hiding a pick, the class read back, the rule's order, and the key's effect on every write.

## Progress

- **Built 2026-12-26**, and reviewed by a separate agent: nothing serious. Taken: a page from an older release is
  refused before the rest of what it sent is read, for every design save (`designSaveProcedure`); the first paint of
  a person's own light theme had no check. Every browser check passed but the one known to fail now and then. Tried signed in on
  the dev site: dark none, published, and back.
- The bar of unpublished changes stacks on a phone, as its words can now be longer.
- **Next:** on live, the migration before the push (docs/database.md, "Applying a migration on live"), with nobody
  publishing themes between the two; then Lilac as Somefreq's light theme with no dark one, on `/admin/themes`.
