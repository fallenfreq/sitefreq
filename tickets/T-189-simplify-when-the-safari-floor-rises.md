---
id: T-189
name: 'Simplify what Safari 17 holds back when the floor rises'
epic: 'Theme and classes'
type: chore
state: unstarted
priority:
created: 2026-12-16
completed:
related: [T-185]
---

**Who it's for and the problem.** The browser floor is Safari 17.4. Some of the theme format's
choices are only there for Safari 17.4–18.1, which lack two things later versions have: relative
colour reading the current colour (`rgb(from currentColor …)`, Safari 18.0) and `scrollbar-width`
(Safari 18.2). When the floor rises past them, these can be made simpler. Agreed with the owner
on 2026-12-16 that each is listed here so none is left behind (T-185).

**What it should do,** once the floor is Safari 18.0:

- **Fill alpha and Text alpha start at 1**, and the formulas reading them lose their fallback to
  the colour unfaded. They start unset today so a colour goes through the fade only when a class
  fades it: on Safari 17.4–17.6 a fade of the current colour fails, and a box filled with its own
  text colour (the badge) would vanish (T-185's fourth review, owner item 2).
- **Faded text fades there too**: nothing to change, but the accepted limit goes (on Safari
  17.4–17.6 faded text shows unfaded).
- **The coloured-text recipe's limit goes**: its relative colour may fail on Safari 17, where
  coloured text shows in the text colour around it (T-185's mapping, owner item 7).

Once the floor is Safari 18.2:

- **Hiding a row's scrollbar** uses `scrollbar-width: none` in the scroll area's fixed CSS, and
  `::-webkit-scrollbar` goes (T-185's design, "Leaves the theme for fixed CSS").

Raising the floor itself is a separate decision, by the share of visitors still on Safari 17.
