---
id: T-016
name: Entering and leaving are the theme's
epic: Theme and classes
type: feature
state: done
priority:
created: 2026-10-18
completed: 2026-12-30
related: [T-174, T-327, T-329, T-330]
---

## Who it's for and the problem

Motion is a look, so it's the theme's, as colour fades are since T-174 (a rule on a state class in
any state, the fade length a token). But components still write their own motion: the drag handle's
fade-out (an animation since T-174), the toolbar's scroll hint fading in and out (a Vue
`<Transition>`), a sheet sliding in, the switch's knob sliding. A theme can't change or drop them,
and a component writing a look goes against components writing only classes that say what's true.

## What it should do

Components say what's happening; the theme draws it; code owns only the timing.

- **Leaving**: a state class for "on its way out: it will be hidden or removed shortly". The theme
  draws it (fade, or slide towards an edge with an `sf-is-edge-*` class: no new class for edges).
  Code adds it when it's time and removes the element once the theme's transitions have finished
  (as Vue's `<Transition>` waits), never after a fixed time.
- **Entering**: the look an element starts from when it first appears, which CSS writes as
  `@starting-style`; a theme rule of that kind, so entering needs no class or code.
- Then the drag handle, the scroll hint, sheets and the knob drop their own motion. The drag handle
  fades in again, both when it first appears and when it comes back, with no wait: before T-174 it
  faded back in after a second's wait, and it has shown at once since.

## Agreed (owner, 2026-12-30)

- The leaving class is `sf-is-leaving`, a context class: "It's on its way out: it will be hidden or
  removed shortly". Components add it through Vue's `<Transition>`, which waits for the element's
  transitions (delay included) before removing it; with none it goes at once.
- Entering is a class too, `sf-is-entering`, a context class: "It's on its way in: it has just been
  shown". The theme's rule for it is the look an element starts from. Components add it through
  Vue's `<Transition>` (its enter-from class), and popovers as they open, taken off a frame later.
  (First agreed as a starting-style rule flag; changed 2026-12-30 once the plan review showed a
  starting style reaches every overlay each time it's drawn: badges, captions, a block the editor
  redraws.)
- Waits: one that keeps something usable (reaching the drag handle, reading a toast) is the
  component's, as it must hold under any theme, one with no motion included; code adds
  `sf-is-leaving` only once the element needn't be usable. One that's only a look is the theme's, a
  delay on its leaving rule. Written in the spec as the convention.
- The root theme draws today's motion.
- Lengths: no new token. One base length, and each kind of motion is worked out from it in the
  theme's own rules (`calc`), so the ratios hold when a theme changes the pace and 0 s turns all
  motion off (T-329 is the wider token clean-up). Root: base 0.2 s, what most systems give a small
  change (Carbon 70–150 ms, Material 50–200 ms); hover and pressed colours, fades and the knob at
  the base (hover was 0.5 s, the drag handle's fade 1 s, the hint 0.15 s), a sheet at 1.5× (0.3 s),
  the page's cross-fade on a theme change at 2.5× (0.5 s, as now).
- The base is renamed `--sf-motion_duration`: "How long a small change takes to show, such as a
  hover's colour or a fade; a theme works out its longer motion from it" (was `--sf-fade_duration`,
  a change of colour). A migration renames it in stored themes.
- The switch only places its knob; the theme's rule for `sf-thumb` transitions all its changes
  (`transition-property: all`), so a theme needn't know how a component moves its thumb. The knob's
  colour then fades with its move (a T-174 limit gone).
- Root draws what's true of `sf-is-overlay`: it fades in and out at the base (only what code shows or
  hides, as it wears `sf-is-entering` or `sf-is-leaving`); one touching the
  screen's bottom or side edge slides from it (1.5×): the sheet (which gains `sf-is-overlay`) and the
  theme page's draft bar. Every overlay that comes and goes takes the leaving transition: tooltips,
  toasts and popovers as well as the drag handle, the scroll hint and the sheet. Check first whether
  the floating toolbar is redrawn as the selection changes (a fade there would flicker).
- Found 2026-12-30: tooltips and popovers are HTML popovers, which the browser hides itself (a click
  outside, Escape), so code can't wait before hiding them. Proved in Chrome: the class added on the
  popover's `beforetoggle` (closing), with `display` and `overlay` in the transition list as
  `allow-discrete`, fades it out whoever closes it.
- So: what Vue removes (sheet, drag handle, scroll hint, toasts) takes the class through Vue's
  `<Transition>`, which removes it once the theme's transitions end; what the browser hides
  (tooltips, popovers) takes it as it starts closing, and the theme keeps it showing (`display`,
  `overlay`, `allow-discrete`; the spec says so). Safari and Firefox lack `overlay`: check WebKit.
- With a block selected, the drag handle doesn't leave when the grace ends: it moves to the
  toolbar, at once (it used to fade out first). T-327 decides how it should move.

## Done

Components write no motion. What appears wears `sf-is-entering` as it first shows, what goes wears
`sf-is-leaving` until it has gone (a popover from the moment it starts closing), and the theme draws
both. `--sf-fade_duration` became `--sf-motion_duration`, the base every motion length is worked out
from, 0 s by default. Root sets 0.2 s: hover and press fade over it, floating boxes fade in and out
and slide from the bottom or right edge over 1.5 times it, a thumb moves over it, and the page's
cross-fade takes 2.5 times it. The drag handle's 2 s wait is only behaviour now. Released as Sitefreq
0.7.0 (spec 0.3.0) and live on Somefreq with Root 2.135.8, 2026-12-30.

## Limits found while building (2026-12-30)

- WebKit 26 hides a closing popover at once, even on a bare page with MDN's recipe: in Safari menus
  and tooltips fade in but not out.
- In the editor a block is always selected, so the drag handle never leaves: when the pointer has
  gone it moves to the toolbar (T-327). It comes and goes only with the toolbar.
- What's on its way out can still be pressed for its 0.2–0.3 s.
- The sheet now wears `sf-is-overlay` (true of it), so Root draws it as other floating boxes: a faint
  line on every side.
- The theme states page has a column for each new class, as for every context class: there a
  floating sample is drawn as it starts coming in or ends going, so it shows nothing. Showing the
  transition there is T-330.
- A menu open inside the toolbar as the toolbar goes vanishes without fading.
- WebKit on Linux (not Safari) starts a menu's fade-in again if the pointer reaches it midway, as
  its hover look names more properties to fade: at most a slightly longer fade.
- In Chrome, at a page's end, the page is longer by the bar of unpublished changes while it slides
  away (0.3 s): nothing on screen moves, only the scrollbar. Clipping its holder would cut its
  shadow.

## Parked

- An author writing `sf-is-entering` or `sf-is-leaving` on a block makes it invisible under Root; a
  validator suggestion could cover it later (plan review, 2026-12-30).
