---
kind: spec
for: [theme, component, content, maintainers]
---

# Context and states

[Context classes](../../glossary.md#context-class) (`sf-is-*`) say what situation an element is in:
touching the screen's edge, loading, in error. [State classes](../../glossary.md#state-class)
(`sf-on-*`) say how a person can use it or is using it: hovering over it, pressing it, having it
selected. The [theme](../../glossary.md#theme) decides how each one shows.

## Context or state

A class is a context or a state by what it's about, not by who sets it. Who sets it can change (an
author writes `sf-is-nested`, code adds `sf-on-selected`); what it's about doesn't.

|          | Context (`sf-is-*`)                                         | State (`sf-on-*`)                                                                                                                     |
| -------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| About    | the element's own situation                                 | how a person can use the element, or is using it                                                                                      |
| Examples | at an edge, floating, loading, in error, out of action here | hovered, focus inside, pressed, disabled, [selected](../../glossary.md#selected), [current](../../glossary.md#current), being dragged |
| Set by   | code while it's true, or the author where it's a plain fact | the browser, where it has the state; otherwise code or the author, while it's true                                                    |

`sf-on-disabled` and `sf-is-disabled` show the difference. `sf-on-disabled` is for a control the
browser has disabled (`:disabled`). `sf-is-disabled` is for something out of action here, whatever
can still be done with it. A disabled element keeps its [loudness](../../glossary.md#loudness) and
[variant](../../glossary.md#variant); the theme shows over them that it's out of action.

## Context classes

The [context classes](../../glossary.md#context-class) say what situation an element is in: where it
sits, or what condition it's in. Code adds them while they're true (from measuring the page, or
from the app's own state: loading, an error), or the author writes them where they're a plain
fact. On a page, nothing adds `sf-is-edge-*` for you: write `sf-is-edge-left sf-is-edge-right` on a
[full-bleed box](../../glossary.md#full-bleed-box) yourself, as it touches the screen's sides.

<!-- begin class list: sf-is-edge-top sf-is-edge-right sf-is-edge-bottom sf-is-edge-left sf-is-overflow-top sf-is-overflow-right sf-is-overflow-bottom sf-is-overflow-left sf-is-overlay sf-is-loading sf-is-sticky sf-is-error sf-is-warning sf-is-disabled sf-is-contained sf-is-nested sf-flush sf-is-entering sf-is-leaving -->

```text
sf-is-edge-top          It touches the top edge of the screen
                        e.g. a sheet sliding down from the top
sf-is-edge-right        It touches the right edge of the screen
                        e.g. a full-bleed box
sf-is-edge-bottom       It touches the bottom edge of the screen
                        e.g. a sheet rising from the bottom on a phone
sf-is-edge-left         It touches the left edge of the screen
sf-is-overflow-top      More of its content is hidden past its top edge, to scroll to
sf-is-overflow-right    More of its content is hidden past its right edge, to scroll to
sf-is-overflow-bottom   More of its content is hidden past its bottom edge, to scroll to
sf-is-overflow-left     More of its content is hidden past its left edge, to scroll to
sf-is-overlay           It floats over other content
                        e.g. a floating toolbar, a toast, a badge placed on a box with sl-over, a
                        caption placed over a picture
sf-is-loading           It's waiting for something to finish
                        e.g. a button whose action is running
sf-is-sticky            It's pinned to its scroll area's edge right now, with content passing under
                        it
                        e.g. the editor's top bar
sf-is-error             Something in it is wrong and needs fixing
                        e.g. a field with an invalid entry, a block with a problem
sf-is-warning           Something in it needs a look but isn't wrong
                        e.g. a weak password, a block the editor suggests changing
sf-is-disabled          Out of action here: present, but not doing its usual job in this place
                        e.g. a session this program didn't open, a setting that doesn't apply right
                        now
sf-is-contained         It sits inside a box that already sets it apart
                        e.g. a button in a toolbar, a row in a menu
sf-is-nested            A group inside another group of the same kind, worn at every level
                        e.g. a submenu, a tree's level, a reply thread
sf-flush                Its content reaches its box's edges, with no room kept inside
                        e.g. a card whose picture runs to its edges
sf-is-entering          It's on its way in: it has just been shown
                        e.g. a sheet opening, a toast appearing
sf-is-leaving           It's on its way out: it will be hidden or removed shortly
                        e.g. a sheet closing, a menu closing
```

<!-- end class list -->

`sl-pin-*` makes an element [pinned](../../glossary.md#pinned) to its
[scroll area](../../glossary.md#scroll-area)'s edge; `sf-is-sticky` says it's
[stuck](../../glossary.md#stuck) there right now.

`sf-is-contained` only says the element is contained: the box it sits in already sets it apart, so
it needn't draw a box of its own. The [theme](../../glossary.md#theme) decides how to show it:
dropping the element's own [surface](../../glossary.md#surface), less padding, a softer colour, or
no change at all. Nothing adds it for you: whoever writes the element decides whether the box
around it sets it apart. It goes on any element that would otherwise draw its own box: a toolbar's
buttons, a menu's rows, a card-like `<div>` inside another.

`sf-is-error` and `sf-is-warning` go on a thing in that condition, such as a field or a block. A
message that reports a failure, or says something needs care, takes the variant for that role
instead: `sf-variant-danger` or `sf-variant-warning` (boxes.md, "Variants").

`sf-flush` drops any padding the theme gives a box, such as a surface or a code block. It's worn
on the box (with `sf-depth-*` on a surface) when what's inside reaches its inner edge (a card whose
picture runs to its edges, a toolbar's slots, a code block's cells).

`sf-is-nested` repeats: each nested level wears it, with no level numbers. So its look must add up
by itself (an indent inside an indent, a see-through tint over a tint, a guide line for each level),
never a step of [depth](../../glossary.md#depth), as depth has only a few fixed steps, one surface
each. How deep a component nests is up to the component.

Every `sf-is-*` class states _intent_ (what is true of the element), never how it looks.
`sf-is-overlay` means "this element floats over content", whether it's a toast, a
[badge](../../glossary.md#badge) or a caption over a picture, not "this element is pill-shaped". An
element can wear several `sf-is-*` classes at once.

## State classes

The [state classes](../../glossary.md#state-class) say how a person can use an element, or is
using it. Four of them name a state the browser already tracks: `sf-on-hover` (`:hover`),
`sf-on-focus-within` (`:focus-within`), `sf-on-active` (`:active`) and `sf-on-disabled`
(`:disabled`).
An element wears these all the time, and the browser says when the state applies: a button with
`sf-on-hover` shows its hover look only while the pointer is over it. Code or the author adds the
others while they're true.

<!-- begin class list: sf-on-hover sf-on-focus-within sf-on-active sf-on-disabled sf-on-selected sf-on-targeted sf-on-current sf-on-ancestor sf-on-dragging -->

```text
sf-on-hover          The pointer is over it
sf-on-focus-within   Something inside it has focus, from a click or the keyboard
sf-on-active         It's being pressed
sf-on-disabled       The browser has disabled it
                     e.g. a button with the disabled attribute
sf-on-selected       The option a setting is set to, out of several; not things gathered to act on
                     (that's targeted)
                     e.g. a colour swatch, a font size, the open tab
sf-on-targeted       Picked out as a whole for the next action to apply to; not a cursor or
                     highlighted text inside it
                     e.g. ticked rows, chosen files, the editor's selected blocks
sf-on-current        The one that's on right now
                     e.g. a pressed toggle, a switch turned on, the page you're on in a menu, the
                     highlighted option Enter would pick
sf-on-ancestor       On the way to the current one, but not it
                     e.g. a menu item's parent, an earlier breadcrumb
sf-on-dragging       It's being dragged
```

<!-- end class list -->

A [theme](../../glossary.md#theme) may style an element wearing one of the four for a browser state
whether or not the state applies (docs/design-system/themes/README.md), so it can fade a change of colour into the
state and back out ("Coming and going", for how long it takes).

To choose between `sf-on-selected` and `sf-on-targeted`, ask whether the element is a setting's
value ([selected](../../glossary.md#selected)) or one of the things gathered to act on
([targeted](../../glossary.md#targeted)). Either can be one element or several, and an element can
be both.

## Coming and going

An element that's appearing wears `sf-is-entering` as it first shows, and loses it once it has been
drawn. One on its way out wears `sf-is-leaving`, and is removed or hidden once its transitions have
ended, or at once if it has none. Elements that are simply there, such as a [badge](../../glossary.md#badge) or a caption, wear
neither. The [theme](../../glossary.md#theme) decides whether and how each shows: the rule for
`sf-is-entering` is the look an element comes in from, the rule for `sf-is-leaving` the look it goes
to, and a transition from the theme's other rules draws the change.

How long motion takes is worked out from one [token](../../glossary.md#token), so a theme's motion
keeps its proportions when its pace changes, and stops when the token is 0:

<!-- begin token list: --sf-motion_duration -->

```text
--sf-motion_duration   How long a small change takes to show, such as a hover's colour or a fade; a
                       theme works out its longer motion from it
```

<!-- end token list -->

Component authors: a component writes no motion of its own. A wait that keeps an element usable,
such as time to reach it or to read it, is the component's: it adds `sf-is-leaving` only once the
element needn't be usable, as a theme may draw no motion at all. An element the browser hides itself,
such as a popover closed by a click outside it, takes `sf-is-leaving` as it starts closing.

Theme authors: a wait that's only part of the look is a delay on your rule for `sf-is-leaving`. An
element the browser hides itself goes at once, unless your transitions keep it showing while it goes:
name `display` and `overlay` among its transition's properties, with `transition-behavior:
allow-discrete`.

## For theme and component authors

**Cascade layers.** [Context classes](../../glossary.md#context-class) are in the `sf-context`
[cascade layer](../../glossary.md#cascade-layer), and [state classes](../../glossary.md#state-class)
in `sf-state`, a later one (cascade-layers.md): where both set the same property, the state wins,
as what a person does shows over a fact. A class's layer follows what it's about, not who sets it.
So a fact that must stay visible while a person acts can't rely on its rule winning.

**Which states an element shows.** Component authors: a [theme](../../glossary.md#theme) draws a
state through its [state class](../../glossary.md#state-class), so an element shows the theme's look
for a state only while it wears that class. `<button class="sf">` gets the theme's button look, but
its hover, press and disabled looks only with `sf-on-hover`, `sf-on-active` and `sf-on-disabled`:
add the ones each element can be in. Keyboard focus has no class: every element that can take
focus shows it, with the default focus outline unless the theme shows it its own way
(docs/design-system/themes/README.md, "What a rule styles").

Why: a theme decides how focus looks, so only it knows where its own look covers the outline. A
class would leave authors guessing where to add it, and one left off would hide focus.

**ARIA with a context class.** Component authors: a loading button (`sf-is-loading`) stays
enabled, marked `aria-disabled`, so it keeps focus. A field in error wears `aria-invalid` with
`sf-is-error`.

**Showing a context.** Theme authors: a [context class](../../glossary.md#context-class) gives you
its intent, and your [theme](../../glossary.md#theme) decides how to show it. A
[compound selector](../../glossary.md#compound-selector) such as `button.sf-is-overlay` that rounds
the button into a pill is your theme's view that a floating button should look like a chip.

Component authors: state the intent (`sf-is-overlay`), and leave its shape, colour and how raised
it looks to the theme.

**Several context classes in one rule.** A rule can need several
[context classes](../../glossary.md#context-class) together: a
[compound selector](../../glossary.md#compound-selector) needing both `sf-is-overflow-left` and
`sf-is-overflow-right` styles content hidden past both edges, at a higher
[specificity](../../glossary.md#specificity) than a rule for either alone.

**Rules for state classes.** Theme authors: a rule for a
[state class](../../glossary.md#state-class) alone applies wherever the class appears, and a
[compound selector](../../glossary.md#compound-selector) beats it with its higher
[specificity](../../glossary.md#specificity). Write one rule for the class alone, then only the
combinations that need a different look: there's no need to write a rule for every
[depth](../../glossary.md#depth) with every [variant](../../glossary.md#variant).

```css
@layer sf-state {
	/* the class alone: for every element wearing it */
	.sf-on-hover:hover {
		background-color: rgb(var(--sf-fg_primary) / var(--sf-alpha-1));
	}

	/* compound selector: only where featured needs a different look */
	.sf-variant-featured.sf-on-hover:hover {
		background-color: rgb(var(--sf-primary) / var(--sf-alpha-1));
	}
}
```
