---
id: T-233
name: "Root's contrast in combinations"
epic: 'Theme and classes'
type: bug
state: started
priority:
created: 2026-12-24
completed:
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
3. **A current or selected avatar at loudness 2 in red or blue, 1.1:1:** white initials on a light
   tint.
4. **A loud fill under the pointer or pressed:** blue 4.0:1 and 3.1:1, red pressed 3.9:1. Hover
   and press darken the fill, and its white text falls below 4.5:1.
5. **A link pressed at loudness 2, 4.15:1.**

**Checks.** The theme states page on Root, for each colour role and loudness; the browser checks.
