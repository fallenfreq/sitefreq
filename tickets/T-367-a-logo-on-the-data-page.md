---
id: T-367
name: "A logo on the Data page, shown by the platform's nav"
epic: 'Split: site from platform'
type: feature
state: started
priority:
created: 2027-01-02
completed:
related: [T-155, T-300, T-302]
---

## Who it's for and the problem

The admin pages show the site's title as text where the site's logo should be. Since page frames
(T-300, 0.6.0) the admin pages are always in the platform's own frame, so a mistake in a site's frame
can't take away the way back to them. The platform's nav (`site-nav`) has no logo: it shows the Site
title from the Data page. Somefreq's moth is in its own nav, which only its Main frame holds. Before
0.6.0 the site's `navigation` setting drew its nav on every page, admin ones too, so the logo went with
that change.

A site with no code of its own can't have a logo at all: `site-nav` is its only nav.

## What it should do

- **The Data page has a Logo entry, a picture:** uploaded there, or picked from those on the Pictures
  page, with the chooser the editor's picture control uses. SVG, PNG and JPG, as pictures take.
- **The logo counts as a use of its picture:** the Pictures page names it, and deleting the picture is
  refused as it is for a picture on a page.
- **`site-nav` shows the logo** as its link home, where the title is now, with the Site title as its
  text for screen readers. With no logo it shows the title, as today. Admin pages, in the platform's
  frame, show it with the rest.

## Decided (owner, 2027-01-02)

- **The admin pages keep the platform's own frame and nav.** A site's own nav can't be made to draw the
  platform's links (`accountLinks`), so it isn't trusted on the pages an admin needs to get back to.
- **The logo is a picture only, never a component.** A site that wants more than a picture (theme
  colours, a logo that changes with the room it has, as Somefreq's does) writes its own nav, and
  sites will want fully their own navs anyway.
- **A nav is two parts:** the author's Main menu, saved on the Data page, and the platform's account
  links, which it gives every nav (they follow sign-in and role, and Sign out is an action, so they
  aren't saved data). `site-nav` puts the platform's after the menu, so a menu can't take their place.
  A site's own nav reads both and draws them its own way. `docs/sites.md` ("Its page frames") already
  says so: check it still reads as what a site's own nav should do.
- **A picture logo looks the same in light and dark themes.** An uploaded SVG is drawn as a picture, so
  it can't take the theme's colours; putting one in the page would need it cleaned of scripts first.
  A themed SVG logo is a ticket of its own if a site with no code asks for one.

## Decided while planning (owner, 2027-01-02)

- **The entry is `siteLogo`, "Logo",** its value the picture's address (`/uploads/<id>`) or `null`, edited
  on the Data page with the picture control (`PictureField`): Choose a picture, Your pictures, Remove.
- **A picture is in use by the site's data when any entry's value holds its address,** the Logo or one an
  admin added, found by reading the data when it's asked, never recorded on save: the data is small, and
  recording uses on every save was more than this needs. Pages keep their own table of uses.
- **The nav draws it 2rem tall,** as wide as its shape, shrunk whole where there's less room.

## Somefreq

Somefreq keeps its own nav (the moth: two drawings, the mark and the name, shown by the room there is,
in the theme's ink). Its admin pages show its title as text unless a picture of the moth is set as
its Logo: the owner's choice, made on the Data page.
