---
id: T-233
name: "Root's contrast in combinations"
epic: 'Theme and classes'
type: bug
state: done
priority:
created: 2026-12-24
completed: 2026-12-25
related: [T-192, T-223, T-226]
---

**Who it's for and the problem.** Everyone reading a site on Root or a theme built on it. Root's
plain look passes contrast, but the theme states page (T-223), run on Root alone in every colour
role and loudness, finds text below 4.5:1 in combinations nothing checked before (2026-12-24;
turned off and loading are accepted, as contrast rules leave them out). Each is taken one at a
time with the owner, who wants to understand them first.

1. **A quiet link, 2.7 to 2.9:1.** Quiet faded the accent's text, though Root's own rule says a
   colour's text isn't faded. **Done (owner, 2026-12-24):** a link's accent text is its text colour
   part, as a colour's text is, so quiet doesn't fade it: 5.04:1, as a plain link. A link drawn as a
   button keeps a button's quiet text. Root 2.135.0.
2. **A parent item (`sf-on-ancestor`) on a loud fill, 1.5 to 2.7:1;** 4.45:1 at loudness 2, and an
   avatar that is a parent item 2.7:1 at every loudness. Its text is a colour mixed for the page.
   **Done for fills (owner, 2026-12-24, after mocks of now and the change in Root and Lilac):** a box
   with a fill keeps its fill's text, as current does (Carbon marks a parent with an indicator,
   Primer not at all; neither recolours its text): 5.85 to 14.88:1. A parent at loudness 2
   with no colour was 4.42:1: the wash is made from the text, so the brand's text darkened it.
   **Done (owner, 2026-12-25, after mocks):** a parent on a loudness-2 box keeps the box's own
   text, as on a loud fill, so it looks like any other item there. Rare: Sitefreq's own menus put
   no loudness on parent items. **To revisit if a parent should show there:** the brand's text
   with the wash stepped once passed (4.86:1, as Root also deepens the text a step), but that is
   exactly the parent under the pointer today, so hover and press would each need a step more.
   Stepping the wash with dark text looked the same as hover.
3. **A current or selected avatar at loudness 2 in red or blue, 1.1:1:** white initials on a light
   tint. The loudness-2 colour rules swapped an avatar's solid fill for a tint but left the fill's
   own text, which current, selected and (after 2) a parent show. **Done (owner, 2026-12-24, after
   mocks):** those rules drop a solid fill's text with the fill, so every colour shows its colour's
   text on the tint, as a tinted button does: 4.86:1 at least in Root, 4.72:1 in Lilac. It covers a
   coloured switch knob too.
4. **A loud fill under the pointer or pressed:** blue 4.0:1 and 3.1:1, red pressed 3.9:1. A loud
   fill fades towards the page, which pales a fill whose text is as light as the page (white on
   a light page); in Dark, brand, featured, amber and green pressed fell to 3.8–4.2:1 the same
   way. **Done (owner, 2026-12-25, after mocks):** stepping every fill away from its text was
   turned down as dull. Instead those colours fade towards the page's text (a fill fade colour,
   set per colour in Root and Dark), and the others keep the fade: 5.17:1 at least, light and
   dark. Dark 1.0.1.
5. **A text link pressed at loudness 2, 4.13:1.** Root's loudness-2 hover and press steps go one
   past a resting wash, but only buttons, links drawn as buttons, chips, tags and statuses have one,
   so a text link skips a step. **Accepted limit (owner, 2026-12-25):** loudness 2 changes nothing
   on a text link at rest and Sitefreq never writes it; the fix was four Root rules for a class with
   no visible effect. Drop the class from the link instead.

**Checks.** The theme states page on Root, for each colour role and loudness; the browser checks.
