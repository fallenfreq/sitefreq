---
id: T-192
name: 'A pastel theme for Somefreq'
epic: 'Theme and classes'
type: feature
state: started
priority:
created: 2026-12-16
completed:
related: [T-179, T-180, T-182, T-186, T-190, T-196, T-223, T-225, T-226]
---

**Who it's for and the problem.** Somefreq had a Pink theme, its Easter egg, which also tested a
site's own themes. It was a few one-off token changes, not a designed theme, so it wasn't written
as a theme file (T-179) and goes when the seed loads files (T-190).

**What it should do.** A proper theme, designed as a whole, as Somefreq's own theme file: a child
of Root, as Dark is. Built and checked against T-223's page; installed on Somefreq once a site can
install its own theme (T-180).

**Direction (owner, 2026-12-22).** A near-white, faintly tinted page was too safe; the theme is
deep and colourful. Chosen from rough mocks ("J"; research and mocks are outside the repo):

- **Colours.** The brand lilac is the page; cards are the same lilac, set apart by deep purple
  borders; one deep purple for text; lime as a second colour, set by this theme alone, with no new
  colour role. Lilac steps 6 and 7 can't be a page: neither dark nor white text reaches 4.5:1 with
  margin there.
- **States.** At rest flat; hover lifts on a hard shadow; pressed flat with a deeper fill, so a tap
  shows on a phone; turned off fades, as Root's does; focus is Root's solid ring; error and warning
  are Root's dashed and dotted lines, in a deeper red and amber that pass on the lilac.
- **Accepted:** a box with keyboard focus doesn't lift on hover, as its own shadow gives way to the
  focus ring.
- **Later:** the night lilac mock ("G") is a deep band within a page for now, and the start of a
  dark version once a child theme can have one (T-182).

## Plan (draft 2, 2026-12-23, after review 1)

**Names (owner, 2026-12-23).** The theme is "Lilac", class `theme-lilac`, a file in Somefreq's own
folder (not the platform's themes), its own ID, Root its parent.

**What it sets.** As Dark does, values where a value is enough, a rule of its own only where the
look differs from Root's, and where Root draws a look from a part, the part, never the CSS property
(docs/design-system/themes/README.md, "Writing a theme's CSS"; docs/design-system/themes/root-theme/README.md, "A theme built on ours"):

1. **Lilac is what white is in Root.** Root's raised boxes, fields, tints and the focus ring's gap
   all read its whitest surface, so Lilac sets that surface to brand lilac (#c8a5ff) and the page to
   it: page, cards, menus, modals, fields and tints are lilac with no rule of their own. Text is deep
   purple (#1a0f2e, 8.93:1); a field's 60% edge is 3.65:1.
2. **Borders separate, as the owner asked.** The border colour at full strength (deep purple), so
   cards, menus, modals, dividers, tables and stuck bars are all drawn with it; one rule gives a
   plain card its border's width and style, as Root's quiet and loud cards already have one.
3. **Flat at rest.** The depth's shadow (its bridge) is none, so a floating tint stays flat too.
4. **Inks and colours.** Danger and warning inks the mock's deeper red and amber (4.61:1, 4.19:1 on
   lilac); success and info inks set too, as Root's (1.68:1, 2.42:1) vanish on lilac. Coloured text
   for warning and success takes less of its colour (about 30%), as Root's half fails on lilac;
   danger and info keep half. Quiet text on a brand tint is checked on the states page, as a
   featured card's 20% tint takes it to about 3.7:1.
5. **Hover lifts** on a hard shadow (4px 4px 0, deep purple); not when turned off. It's set
   through Root's `own-shadow` part (below), so the ring past a line and the lift show together.
6. **Pressed is lime** (#a8dc6c, the mock's), flat: a fill set through Root's fill parts, its text
   deep purple (11.4:1), as white on lime is 1.28:1; swatches and avatars keep their own colour.
   Lime has no spec token, so it's a part of Lilac's own.
7. **Root's** for focus, turned off, error and warning, which draw in the text colour and the inks
   above, and for everything else until the states page shows a failure or a clash. Each value
   changed gets its reason in its note.

**Root's `own-shadow` part (owner, 2026-12-23).** Root's ring past a line is a shadow, and it
dropped the element's own: Lilac's lift would hide the ring of a focused error under the pointer. A
shadow property holds a list, so Root gains a part for an element's own shadow (a depth's, a shadow
utility's, a theme's on a state), and its ring past a line is drawn as the ring, then that part: both
show. A Root theme part, in Root's file and docs only, not the spec or the platform's code; it
doesn't pass down. Theme authors building on Root set it, never `box-shadow` (docs/design-system/themes/root-theme/README.md,
"A theme built on ours"). A stacked shadow (T-196) goes into it whole.

**Open (owner).** The brand's fill: deep purple is also the
text colour, so a link and a parent menu item lose their colour. Dark mode for a visitor whose
system is dark (below).

**How we see it before it can be installed.** A trial on localhost:5174 from this ticket's
worktree, nothing committed for it: a Vite setup of its own that answers the stylesheet's address
(`/styles/sf-system`, so the states page's forcing reaches it) with one built on each load from the
platform's seed plus this file, printing the build's warnings, and puts `theme-lilac` on the page.
Signing in, pages and data still come from the main dev server. An admin page's automatic rebuild
leaves it alone (the trial's build stamp is its own). The build is one function the check below
shares. Judged on the states page in each colour role, loudness and surface: axe for text; lines,
inks and edges worked out by hand, each in its value's note.

**Check.** A test that Somefreq's theme file builds with no warnings, as the seed's must.

**Accepted.** A lift is its shadow only: a theme never moves boxes.

**Dark mode, until T-182 (owner, 2026-12-23).** Themes stack (docs/design-system/themes/README.md, "Themes stack, as
dark mode does"), and the dark switch puts `theme-dark` on the same element as Lilac's class, where
the two mix by stylesheet order: neither is a design. So while Lilac is Somefreq's theme, Somefreq
hides its dark switch, until Lilac has a dark version of its own (T-182). Hiding it isn't enough:
every page turns dark at first paint when the system asks for it, so a site must be able to say its
theme has none (open, above).

**Not here.** Installing it on Somefreq (T-180); the dark version (T-182).

**Built (2026-12-23, branch t192-lilac, not yet committed).** Root 2.132.0 with `own-shadow` and
`ring-shadow` (the ring needs a part of its own, so the shadow is always "ring, then own"); the
shadow utilities are the fixed CSS's, not Root's, so they still give way to the ring (accepted, as
T-186 retires them). Lilac 0.1.0 in `somefreq/themes/`: the plan's values, plus a third of a
colour in its text (half was 4.1:1 on current and selected), featured text deep purple (lime mixed
in was 4.16:1), and Lilac's own part `second-color` for lime. Somefreq's check that its themes build
cleanly; the trial's Vite setup is uncommitted. On the states page in every colour role and
loudness, axe's only failures are turned off and loading (accepted) and two Root faults.

**Found in Root (not Lilac's to patch).** A colour's text on a fill of another colour: "on ancestor"
on a loud button or an avatar (1.5–2.6:1), and selected or current on an avatar at loudness 2
(white initials on a tint, 2.2:1). A quiet link fades the brand's text (3.7:1 on lilac), where
Root says a colour's text isn't faded.

**After T-226 (2026-12-23).** The spec's accent beside the brand: Lilac's brand is violet for the
main thing to do, its ink deep purple (the logo); the accent is the violet, its ink the violet
itself; lime is a part of Lilac's own, `pressed-color`, a fill only (lime as the accent failed
4.5:1 for text: T-226). The `second-color` part and the featured rules are gone.
