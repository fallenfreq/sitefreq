---
id: T-178
name: 'The main theme gets a class like the others'
epic: 'Split: safe setup and themes'
type: feature
state: done
priority:
created: 2026-12-15
completed: 2026-12-15
related: [T-079, T-105, T-159, T-173, T-177]
---

## Who it's for and the problem

Every theme but the main one applies only inside an element with its class (`@scope`), the
nearest theme winning where they nest. The main theme applies to the whole page and has no class,
so inside a dark section nothing can switch back to the main look, and only a theme built as
"the root" can be the main one. Also, only the main theme's tokens make classes and editor
options: a spacing step only a later theme defines gets no class (measured in the plan's checks).

## What it should do

- The main theme (position 0, T-177) gets a class and is written inside it as any other theme is;
  its class starts the look afresh (the design below). Any installed theme can be the main one.
  Root gets its own class in a migration.
- **Check first:** the platform's hand-written layout CSS comes after the database rules of its
  layer on purpose, to win ties. A scoped rule beats an unscoped one of equal specificity, so once
  the main theme is scoped its rules would win those ties instead (the plan reproduced this with a
  made-up rule; its real-page comparisons found no change). List the real overlaps and check saved
  pages before changing how it's written.
- The page needs the main theme's class from its first paint. The plan has startup put it on the
  document; also weigh writing the main theme for `:root` as well as its class, which needs no
  startup step (T-173: Safari waits for the theme).
- The CSS's classes and the editor's options come from every theme that's on, in order, not only
  the main one, without changing any theme.

## Progress (2026-12-15, uncommitted)

Built: every theme written inside its class, the main one for `:root` as well
(`:root, .theme-root`), so no startup step; classes and editor options from every enabled theme's
tokens; Root's class `theme-root` (name approved by the owner) in a migration and the seed;
a theme with no class refused. Unit tests, typecheck and the browser checks pass but for the new
check below; the stylesheet's elements compare equal before and after on real pages (72 cases).

Then built the design below (code review's fixes in): a theme's tokens and the page's base look
worked out again at every theme root; other themes stop at the main theme's class, which also
unsets tokens only they set; a theme's rules reach the element wearing its class
(`:where(:scope, *)` on the styled element). New browser checks: a section and a box wearing
the dark class look as with dark on the page; both fail with the old behaviour put back.
Checks: typecheck and unit tests pass; browser checks 1,385 of 1,386 (the other is T-105's
cursor check, 4 of 5 on rerun), Somefreq's 5; every element's style on six real pages, light,
dark and pink, two widths, both browsers: unchanged but for the floating toolbar's 2px jitter,
which the same stylesheet shows against itself.

## Design for the open part (approved by the owner 2026-12-15; review fixes folded in)

One idea: **a theme root** is where a theme starts: the page (`:root`) and every element
wearing an enabled theme's class. At every theme root the theme stack is worked out again.

- **Where themes start** has one owner in the generator. From the enabled themes' classes it
  gives each theme its scope (`@scope (.theme-x) to (.theme-root)`; the main one
  `@scope (:root, .theme-root)`, so the main theme's class starts afresh, the one theme with no
  `to`), the theme roots for tokens and the themed elements for the base look. Nothing else
  builds a theme selector.
- **Tokens:** each theme's tokens are written in its scope on `:where(:scope, <theme classes>)`,
  so at every theme root the nearest theme that sets a token wins, and a token set from another
  is worked out there from the nearest values (T-079). Same element: the later theme wins, as
  now. No reading of token values to find which come from others.
- **Rules:** written in the same scope as now, with the `to`, and reaching the element wearing
  the class (code review: without it, a box wearing a theme's class got the outer theme's rule
  for its own classes).
- **Base look:** the fixed CSS gives what the page's base look is (text colour, background,
  font, size, line height from tokens), apart from the focus ring; the generator says where:
  `:where(body, :not(:root):is(<theme classes>))`. Not `<html>`: there it would size `rem` from
  the theme's base text size and cover a theme's own `body` background below a short page
  (review, both browsers). A box's own fill (a later layer) still wins on a themed box.
- **A theme class on an element inside a box** (approved by the owner): the element starts as a page
  in the theme (page surface, base text size), and the box's own handed-down looks (the colour
  it gives what's inside) don't follow the theme. To theme the box, the class goes on the box.

Others: daisyUI sets background and text colour on `:root, [data-theme]` and writes its tokens
set from others again there (`--root-bg: var(--color-base-100)`). Radix sets type and text colour
on every `.radix-themes` root, writes its tokens set from others there again
(`--focus-9: var(--accent-9)`), writes its light theme for `:root, .light` and writes dark again
at nested roots not wearing `.light`; it paints a root's background only behind a setting. Ours:
doing it with `@scope` nearness, so any number of themes stack in page order.

Checked on test pages in Chrome and WebKit: a section's theme moving `--sf-primary` with
`--sf-primary-4`; a dark section; dark inside a theme that sets the page surface from another
token; main > dark > pink; two themes on one element; Root's class back inside dark with a
dark-only rule stopping; dark on `<html>`; a fill on the themed element. Nothing in the app sets
a theme token on an element (`--sf-shadow-color` isn't one). An author's own token on an element
is overridden at a theme root inside it: an accepted limit.

Then: T-079 is done by this. The spec: "Turning a theme on" gains the base look and the
inside-a-box limit; "Themes stack" says the main theme's class starts afresh; the paragraph
telling a section's theme to set `--sf-primary` itself goes. Measure, light and dark: real
pages before and after (`<html>` stays 16px, the colour below a short page), editor screens.
