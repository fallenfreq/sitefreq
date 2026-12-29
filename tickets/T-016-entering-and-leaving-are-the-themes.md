---
id: T-016
name: Entering and leaving are the theme's
epic: Theme and classes
type: feature
state: unstarted
priority:
created: 2026-10-18
completed:
related: [T-174, T-327]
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

Questions first: the leaving class's name, whether `@starting-style` fits the theme format as a
rule kind, and how a component's own behaviour timing (T-327's drag handle) meets the theme's.
