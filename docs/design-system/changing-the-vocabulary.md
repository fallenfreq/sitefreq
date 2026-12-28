---
kind: spec
for: [theme, component, maintainers]
---

# Changing the vocabulary

The [vocabulary](../glossary.md#vocabulary) must stay small and stable: growing is the main way it
goes wrong. A new class, [element marker](../glossary.md#element-marker) or
[token](../glossary.md#token) joins only by passing its test, and a new scale's steps are named by
what they must promise.

## Vocabulary governance

The test for a new class: does its meaning hold under any [theme](../glossary.md#theme)?

| Class                  | Belongs? | Why                                                                                        |
| ---------------------- | -------- | ------------------------------------------------------------------------------------------ |
| `sf-variant-danger`    | Yes      | Danger is intent                                                                           |
| `sf-on-hover`          | Yes      | Hover is a state                                                                           |
| `sf-depth-1`           | Yes      | Its [depth](../glossary.md#depth) says which box seems above which                         |
| `sf-variant-subtle`    | No       | Redundant: [loudness](../glossary.md#loudness) already says how much attention it asks for |
| `sl-columns`           | Yes      | Columns are layout                                                                         |
| `sf-fg_primary`        | Yes      | A shared value with a meaning (a [semantic token](../glossary.md#semantic-token))          |
| `sf-loudness-1`        | Yes      | How much attention it asks for is intent, not a look                                       |
| `sf-is-overflow-right` | Yes      | A situation code sets while it's true, not the author's intent                             |
| `sf-is-edge-top`       | Yes      | It touches the screen's edge; the theme decides what that does to its corners              |
| `sf-boundary-top`      | Yes      | Says its top side is set apart, not which CSS property does it                             |
| `sf-divide-y`          | Yes      | Says its children are set apart from each other                                            |
| `sf-variant-alt-1`     | Yes      | "Told apart from a sibling" is intent any theme can show; the theme decides how            |
| `sf-variant-glass`     | No       | Glass is a look, not intent                                                                |
| `sf-variant-card`      | No       | A card is a component, not intent                                                          |
| `sl-sidebar`           | No       | A sidebar names its content, not a layout                                                  |

If understanding a class needs knowing how the theme looks or what the content is, it doesn't
belong.

The classes the Guide's pages list are the [vocabulary](../glossary.md#vocabulary) today
(docs/design-system/README.md, "The Guide"). A new [bundle](../glossary.md#bundle) family (such as
`sf-depth-*`), [variant](../glossary.md#variant) or [state class](../glossary.md#state-class) joins
only by passing the same test. A bundle family and an
[element marker](../glossary.md#element-marker) each have a second test as well, in their own
sections.

## Second-level test for bundle families

A new [bundle](../glossary.md#bundle) family passes the test for any class, and then this one: do an
element's role and its look ever need to differ? Headings pass it. `<h1>` to `<h6>` say a heading's
place in the outline and `sf-heading-*` how prominent it looks, so a nested h1 can look like
`sf-heading-2` (text.md, "Headings"). Body text has no such split: a `<p>` is prose, and how much it
stands out is a job for a class that sets one property (`sf-text-lg` for a lead paragraph), not a
bundle. Add a bundle family only when the two really differ.

A new family's classes go in the `sf-bundle` [cascade layer](../glossary.md#cascade-layer), with
the other bundles (cascade-layers.md).

## Rules combine on one element, where they can

A [theme](../glossary.md#theme)'s rule favours an element and the classes and states on that same
element over an element picked out by one it's inside (a descendant or child
[combinator](../glossary.md#combinator)). When a component needs a look for one kind of thing, it
puts that kind on the element itself: an HTML element where one exists (`menu.sf-is-nested`, a
nested group in a menu), else a marker (`sf-tree.sf-is-nested`, once trees exist). A theme's rules
stay "this element with these classes looks like this", which a theme editor can show.

The known exceptions:

- A [pinned](../glossary.md#pinned) element while content passes under it, picked out inside its
  [scroll area](../glossary.md#scroll-area)'s `sf-is-overflow-*` (scroll-areas.md, "Theme
  authors").
- An HTML element the page's HTML puts inside another, with no class of its own to say where it
  is: a table's cells, by the [depth](../glossary.md#depth) the table sits on
  (`.sf-depth-1 th.sf`).

## Admission test

A new [element marker](../glossary.md#element-marker) passes the test for any class, and then this
one: once the [depth](../glossary.md#depth), [loudness](../glossary.md#loudness), size,
[variant](../glossary.md#variant) and [state classes](../glossary.md#state-class) have applied, is
anything left that's specific to this kind of thing?

- **`sf-card` — rejected.** `sf-depth-1 sf-loudness-*` already makes a card. Nothing specific to
  cards is left, so a marker would only be another name for classes authors can write themselves.
- **`sf-chip` — accepted.** Chips often want corners unlike those the
  [theme](../glossary.md#theme) gives a plain button (a pill when buttons are square, or square
  when buttons are pills): a choice for chips alone, which depth,
  [loudness](../glossary.md#loudness) and size can't make. It's the same kind of rule as a
  `button` [element selector](../glossary.md#element-selector) setting `border-radius`: what's
  left that those classes can't say.
- **`sf-menu-item` — accepted.** A menu's rows are buttons, links, group headings, labels holding
  a control, and options. HTML has `<menu>` and `<li>` but no element for the row you press inside
  an item, and a theme's rule doesn't pick out an element by the menu it's inside. Rows often want
  corners and an edge of their own, as chips do, and a label row needs a
  [base style](../glossary.md#base-style): the rule for the marker alone gives it a button's, so
  its text lines up with the other rows'.

A marker with no rules left once those classes cover the general case isn't earning its keep: drop
it, and leave the look to those classes. The exception is a component's own marker: those classes
may cover its default look, but a theme still needs a name to style that component by, so the
marker may start with no rules, as that hook.

## When a token belongs

A new [token](../glossary.md#token) joins only by passing three rules.

**Used in more than one place.** A [token](../glossary.md#token) earns its place only if its value
is used in more than one place. A token used by one class only is a step in between for nothing:
the class uses the value the token points to instead.

- `--sf-shadow` ✓: every shadow reads it
- `--sf-card-radius` ✗ if only `.sf-card` uses it: use `var(--sf-radius-2)` directly

**Aliases only for theme-level decisions.** A [semantic token](../glossary.md#semantic-token)
that only points at a [scale step](../glossary.md#scale-step) is right only when it stands for a
choice the [theme](../glossary.md#theme) makes: `--sf-primary` pointing at a step of
`--sf-primary-*` is, as the theme decides which step of its scale is the brand.
`--sf-alpha-subtle` pointing at `--sf-alpha-3` isn't: "subtle" is an opinion about styling, not a
choice the theme makes. Use the scale step itself.

**Compose before naming.** If a value can be built where it's used from
[tokens](../glossary.md#token) that exist
(`var(--sf-stroke-1) solid rgb(var(--sf-border_color) / var(--sf-border_alpha))`), build it
there: a new token for the whole value earns its place only when a
[theme](../glossary.md#theme) would plausibly change the whole value as one, not just its parts.

## Naming a new scale's steps

A new scale's [steps](../glossary.md#scale-step) are named in one of the two ways the
[vocabulary](../glossary.md#vocabulary) uses (naming.md, "Naming convention"):

- **Named**, only when the meaning needs each step's amount (`sm`, `lg`; `tight`, `wide`): the
  names say it, and their order follows from them.
- **Numbered**, for any other scale, such as heading levels, typefaces or how rounded corners are:
  each step's value is the [theme](../glossary.md#theme)'s.

## Removing or changing a name

The spec has a version, as a package does. Removing a name, letting a
[theme](../glossary.md#theme) set a property in fewer places (themes/README.md, "What a theme may
write"), or anything else that takes away from what a theme or page may write raises its major
version. Adding a name, deprecating one, letting a theme set a property in more places, or anything
else it adds raises its minor version. Any other change, such as a wording made clearer, raises its
patch version. While its major version is 0, each raises one number less: what takes away raises
the minor version, and anything else the patch.

- **From version 1.0.0, a name is deprecated for at least one release before it's removed.** It
  keeps working meanwhile, and a theme using it is warned, so its author has that long to change it.
  Before 1.0.0 a name may be removed at once.
- **A name's meaning never changes**, as CSS never changes what an existing property or keyword
  does. A new meaning is a new name, and so is a rename; the old name is deprecated.
- **A token added comes with a default value**, used where the
  [root theme](../glossary.md#root-theme) doesn't set it, so a root theme made before the [token](../glossary.md#token)
  still has it. A default is never taken away.
