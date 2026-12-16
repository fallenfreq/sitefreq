---
id: T-188
name: 'The theme editor flags only real ties between rules'
epic: 'Theme and classes'
type: feature
state: unstarted
priority:
created: 2026-12-16
completed:
related: [T-185]
---

**Who it's for and the problem.** A theme maker can write two rules, in one layer, that set the
same part on classes that can meet, where neither rule names the other's classes and no order
number ranks one above. Which one shows then comes down to how the rules happen to be written. A
warning in the theme editor would catch it, with its fix offered: a rule for both classes together,
or a part each (T-185's design, "No winner by accident").

**Why it's later.** Run on the root theme as mapped (2026-12-16), the plain check flagged 275 pairs,
195 with each element marker counted as one kind of thing, and nearly all were noise. Until it can
tell real ties from those, the rule stays a documented convention (owner, 2026-12-16).

**What it should do.** Flag only real ties, by ruling out:

- **The same answer**: both rules give the part the same value (a paragraph and a field both
  "hold text"; touching the top or the left edge both square the top-left corner).
- **Classes that never meet**: the one-at-a-time groups (variants, sizes, depths, loudness, heading
  levels), element markers (a box is a chip or a field, never both), and the elements each marker
  goes on (a button is never a field), which the vocabulary would state.

Not by the combinations pages use: a theme is used by people whose pages nobody can see, so a
combination no known page has can still meet on theirs (owner, 2026-12-16).

What's left are real meetings to settle, such as an avatar holding only an icon in a colour.
