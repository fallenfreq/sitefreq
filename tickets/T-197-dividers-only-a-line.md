---
id: T-197
name: 'Dividers can only be a line'
epic: 'Ideas, not decided'
type: idea
state: unstarted
priority:
created: 2026-12-17
completed:
related: [T-185, T-190]
---

**Who it's for and the problem.** A theme author who wants dividers drawn some other way than a
border. Since T-190, the line between a layout's children (`sf-divide-x`, `sf-divide-y`) and the
line under a table's rows are fixed CSS: a theme sets only the divider (`--sf-divider`), which is
always written as a border (width, style and colour). So a theme can't draw a divider as a shadow,
a gradient, an inset line that stops short of the edges, or spacing alone, and can't make the rows'
lines differ from the children's. Before T-190 a theme's rule could draw it any way: the screen
tests' test theme drew it as a shadow, and now draws a thicker dashed border instead.

**What to look at.** How other theme systems let a theme style dividers (Tailwind's divide
utilities are borders too), and whether the spec should offer more than the line: more spec parts
the fixed CSS reads, or a shape for "between children" a theme's rules can name.

**Owner, 2026-12-18:** the divider is the one spec part that works unlike the rest (any theme sets
it, it passes down, unset draws no line), which suggests its design is wrong, not just limited. Look
at that too. If this ticket changes how dividers work, correct the spec where T-190 wrote them up:
docs/design-system/themes/README.md, "Parts the app reads" (the divider paragraph), naming.md (the
kinds table's divider row), corners-lines-shadows.md, "Divide", and responsive.md, "A hidden block
leaves nothing behind" (dividers count only shown blocks).

Also decide whether authors may set the divider in an inline style, as its `--sf-` name says
(naming.md, "For theme and component authors": `--sf-*` is a value an author could reasonably write
inline), and make naming.md's divider row match.
