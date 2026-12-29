---
id: T-174
name: Colours worked out from a fading parent restart their fade every frame
epic: Small clean-ups
type: bug
state: unstarted
priority:
created: 2026-12-14
completed:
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
