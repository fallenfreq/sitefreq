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

The fade on every element is gone; fades are the theme's. The SF system gained a rule on a state
class in any state (`.sf-on-hover` without `:hover`, the file's `"inAnyState": true`), as a fade
into a state and back out needs, and a token for how long a change of colour takes
(`--sf-fade_duration`, a new `duration` kind, 0 s by default). Root fades the colours of what has a
hover or pressed look over 0.5 s; what sits in it follows its colour. A change of the page's theme
cross-fades the whole page in one go over the same length (a view transition); the first, as the app
starts, is at once, as it is in a browser without view transitions. A check counts each element's
fades on a change of theme and on hovering the editor menu's Dark mode row (a switch in a hoverable
row): each colour once, in Chrome and WebKit (with the old fade on every element it found 30 and 288).

Limits: what only becomes current or selected (an option list's highlighted row, the switch's knob
fill) changes at once; something in a control with a colour rule of its own (the warning count's
number) changes at once while the control fades; Chrome sends the pointer nowhere during the page's
cross-fade, so a second press of the switch then is lost. The drag handle's fade-out is an animation
of its own until components' motion moves to the theme (T-016); it now shows at once when the
pointer comes back, and when it moves to the selected block's place in the toolbar (it faded in after
a second's wait).
