---
id: T-174
name: Colours worked out from a fading parent restart their fade every frame
epic: Small clean-ups
type: bug
state: done
priority:
created: 2026-12-14
completed: 2026-12-29
related: [T-016, T-279]
---

## What happens

When the page's colours change (a theme switch), some text finishes fading well after the rest:
likely the owner's "text fades at different times". The cause is the fade on every element
(`* { transition }`, T-016) meeting colours worked out from the parent's: while the parent fades,
the child's value changes every frame, and each change restarts its own 0.5 s fade.

- Chrome: plain inherited text fades once with its parent (0.5 s). Quiet text, whose colour is the
  parent's made see-through (`rgb(from currentcolor …)`), restarted 31 times and finished at 1.0 s.
- WebKit: every nested element restarts every frame, even with plain inherited colour; fades
  finished at 1.9–2.4 s, later the deeper the element. 2,658 fades started, against Chrome's 46.

Measured 2026-12-29 on the seeded test site, the body's colours changed after load. The dark
switch itself wasn't tried: the local site had no dark theme set.

First written for the nav's current-page link fading into its look on a first load. That came from
the app showing before the router knew the page; since T-279 it shows once the router is ready, and
eight first loads (Chrome and WebKit, slowed stylesheet or not, light and dark) had no fade.

## What should happen

Colours change together. The usual way: no fade on every element; a theme switch cross-fades the
whole page in one go with a view transition (or turns fades off during it), and the controls that
tint on hover carry their own fade.

## How to see it

On the test site, in WebKit, change the body's colour after load and count `transitionrun` events
per element: they repeat every frame until the fades end.

## Done

The fade on every element is gone. Fades are the theme's (the format already takes `transition-*`):
Root fades `button.sf` and `a.sf` over 0.5 s, and what sits in them follows their colour. A change of
the page's theme (the light/dark switch, an own theme, an admin's preview) cross-fades the whole page
in one go over 0.5 s, a view transition; the first, as the app starts, is at once, as it is in a
browser without view transitions. Measured after, on a switch: only buttons and links fade, once
each (16 fades in Chrome, 14 in WebKit, against 2,658 before), and the switch's knob slides.

Limits: a stateful control that isn't a button or link (a menu's label row, a `summary`,
an option list's row, the switch's knob) changes at once; something in a button with a colour rule
of its own (the warning count's number) changes at once while the button fades; in Chrome the page
takes no pointer during the 0.5 s cross-fade, so a second press of the switch then is lost.
