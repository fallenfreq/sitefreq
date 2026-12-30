---
kind: spec
for: [theme, component, maintainers]
---

# Components

A component writes the design system's classes into its own markup, and its CSS reads the
[theme](../../glossary.md#theme)'s [tokens](../../glossary.md#token), so it looks right under any
theme: the Card wears `sf-depth-1`, and each theme decides how that looks. A component that draws a
[block](../../glossary.md#block) on a page, such as a Card or Columns, is a
[component block](../../glossary.md#component-block). Content authors put blocks inside it, so it
also has to keep the system's layout working around and inside it.

## How a component becomes a block

A component becomes a [component block](../../glossary.md#component-block) by joining the editor's
components, with a unique ID, the name of the element it's written as and what it can hold:
[blocks](../../glossary.md#block) or text. Its props are its settings. In a page's HTML it's that element, its
settings as attributes and its classes as any block's: `<layout-columns columns="2" class="…">`.
A setting has its component's default, or is needed, and may have a set of choices; the editor offers it in the
[Attributes panel](../../glossary.md#attributes-panel). The component's template, in its own file,
may hold any HTML; a page's HTML is narrower (page-format.md, "A page's HTML and a component's
file").

## A component block's two boxes

A block rendered by a Vue component (a TipTap [node view](../../glossary.md#node-view)) is two
boxes, in the editor and on published pages:

```text
component root                the block's box: wears the block's classes
  [data-node-view-content]    content box, rendered where the component puts <slot />
    the child blocks
```

The component's root is the block's box, as a plain [block](../../glossary.md#block) is one box: its
parent places it. It wears TipTap's `data-node-view-wrapper` attribute, and the classes the editor
adds while a page is edited: `sf-on-targeted` when the block is selected, on its own or with others;
`sf-is-error` or `sf-is-warning` when it's flagged as a [problem](../../glossary.md#problem) or a
[suggestion](../../glossary.md#suggestion).

[Theme](../../glossary.md#theme) rules, and the [fixed CSS](../../glossary.md#fixed-css) of `sl-`
classes, still reach the blocks in the content box as if they were the root's
[direct children](../../glossary.md#direct-child) (docs/design-system/themes/README.md, "Rules are
written for the page's HTML").

**A layout's content box draws nothing** ([`display: contents`](../../glossary.md#display-contents))
where the layout spaces its items with a gap (layout.md, "One arrangement per box"), so the
[blocks](../../glossary.md#block) inside are laid out as the layout's own items. They come after the
component's own parts, as their siblings: in a divided layout with a heading of its own, the first
block gets a line. A component whose root has no such layout, such as only `sl-center`, keeps a real
content box, and its blocks are spaced inside it as in any
[flow container](../../glossary.md#flow-container).

A [collapsing](../../glossary.md#collapse) layout queries the width of a
[container](../../glossary.md#container) around it. The boxes that become containers are set out in
responsive.md, "Which box is the container".

## Writing a component block

Component authors: content authors put [blocks](../../glossary.md#block) in your component, so these
rules keep the system's layout working around and inside it.

- **Render one root element and let attributes fall through** (Vue's default, no
  `inheritAttrs: false`). The root is then the [block](../../glossary.md#block)'s box: it wears the
  block's classes and TipTap's attribute, without which the block doesn't show.
- **Don't declare `click`, `pointerdown`, `mousedown`, `copy`, `cut` or `paste` as your
  component's own events** (`emits`). The editor listens for them on your root; declared, they
  reach your component instead, and selecting the [block](../../glossary.md#block) by clicking,
  locking its own parts, and copy and paste stop working.
- **Keep your CSS in the `ui` [cascade layer](../../glossary.md#cascade-layer)**: write
  `@layer ui { … }` inside each component's `<style>` block. A scoped style is fine: the app's
  [component blocks](../../glossary.md#component-block) write `<style scoped>` holding
  `@layer ui { … }`. Where your [block](../../glossary.md#block) sits (hide, show, pin,
  [bleed](../../glossary.md#bleed)) is set on your root in the `sl-layout` layer, which beats `ui`
  but loses to CSS outside any layer: CSS of yours outside a layer would undo it
  (cascade-layers.md).
- **Your CSS loses to the [theme](../../glossary.md#theme)'s rules.** `ui` is below every layer a
  theme writes in, so where a theme's rule for a class or element your element wears sets a
  property, it beats yours, whatever your selector. An element without `sf` gets none of the
  theme's look for that element. On `<ul class="sf">` the theme draws its list
  markers, whatever `list-style` you set; a list you draw yourself leaves `sf` off, as a `<ul>`
  without it has none (page-format.md, "Blocks"). To win over the theme's
  [bundles](../../glossary.md#bundle) and [variants](../../glossary.md#variant), set the property
  with a class instead (the next section).
- **Write no motion of your own.** Motion is a look, so it's the
  [theme](../../glossary.md#theme)'s: an element appearing or going wears `sf-is-entering` or
  `sf-is-leaving` (context-and-states.md, "Coming and going"), and the theme draws it. A transition
  of yours would mix with the theme's setting by setting, so neither would work as written.
- **Put `<slot />` directly in the root** when the [blocks](../../glossary.md#block) should be your
  layout's items. Anything in between makes them that box's items instead.
- **Don't give the root a height of its own to fill a row** (`height: 100%`). In a row it
  stretches already; a height of your own fills the row even when the page builder aligns the
  row's [blocks](../../glossary.md#block) to the top or middle (measured in Chrome and WebKit).
- **Avoid containers of your own.** A [container](../../glossary.md#container) takes no width from
  its content, so your [block](../../glossary.md#block) is 0 wide wherever its width comes from its
  content (a cluster, a table cell). If you need one, name it and query it by name
  (`container: my-card / inline-size`, `@container my-card (…)`). A name doesn't stop the
  system's [container queries](../../glossary.md#container-query) from finding it; it makes sure
  yours find it.
- **Don't size the slot by its content in your own CSS** (a flex row, `fit-content`): a
  [collapsing](../../glossary.md#collapse) [block](../../glossary.md#block) inside it would be 0
  wide (responsive.md, "Nothing sized by its content is a container"). Use `sl-` classes for that;
  the system knows which of their boxes are sized by their content.
- **Prefer `overflow: clip` to `overflow: hidden`.** `hidden` makes the box one that scrolls
  (with no scrollbar), so a [pinned](../../glossary.md#pinned) [block](../../glossary.md#block)
  inside stops sticking.
- **Put a layout of your own around a collapsing layout in your component** (a Stack will do),
  or give your root one. A [collapsing](../../glossary.md#collapse) layout queries the nearest
  layout around it that can be a [container](../../glossary.md#container) (responsive.md, "Which box
  is the container"). With none of yours, it queries the page around your
  [block](../../glossary.md#block), so when your layout stacks depends on where the block is placed.
  Measured: Columns in a component with no layout, in one side of a Split, stacked when the whole
  Split was 640px (their side 312px); with a Stack around them, they stacked when their side was
  640px.

## Classes and tokens in a component

Component authors: the elements in your template wear only the classes you write. On a page, the
editor puts `sf` on quotes, lists and code, and its level's `sf-heading-*` on each heading
(page-format.md, "Blocks"); it puts nothing on your template's elements. Write them yourself:
`<ul class="sf">` for the [theme](../../glossary.md#theme)'s list, `<h2 class="sf-heading-2">` for
a heading's look.

Give an element a class first, then a [token](../../glossary.md#token) named for its use. A
component doesn't use the editor's colour and [alpha](../../glossary.md#alpha) classes
(page-format.md, "Classes, not values"). Choose, in this order:

1. A class that says what the element is, such as `sf-depth-1` for a card (naming.md, "The
   vocabulary is the contract; the CSS properties a class sets are the theme's choice").
2. A [token](../../glossary.md#token) named for its use, such as `--sf-border_color` for a
   dividing line.
3. Only if no such token fits, a step of a range, such as `--sf-primary-3` or `--sf-text-4xl`.

Why: so the component still looks right when the theme changes. Each theme decides how a card or a
dividing line looks; a range step is only a value, and it may not suit another theme.

Where a class sets the property you want to that token, write the class in your markup, as the
app's components do: `<p class="sf-text-4xl">` for a big price, not `font-size: var(--sf-text-4xl)`
in your CSS. Use the token in your CSS for what no class sets, such as a dividing line's border.
The class is in a later [cascade layer](../../glossary.md#cascade-layer) than the theme's
[bundles](../../glossary.md#bundle) and [variants](../../glossary.md#variant), so it wins on that
element, as a content author's would; your CSS is below them all (cascade-layers.md).

A component's own [element marker](../../glossary.md#element-marker) is a name for themes to style
that component by. It's [vocabulary](../../glossary.md#vocabulary), as any class is: you don't make
one up, as a new marker joins only if the maintainers admit it by the admission test
(changing-the-vocabulary.md, "Admission test"). A component's own marker may start with no rules of
its own, where the classes it wears already give its default look. Without one, the classes are
its whole look: a card is `sf-depth-1`, with no `sf-card`.

A component that scrolls, or pins a bar to an edge, follows Scrolling's rules for component authors
(scroll-areas.md, "Component authors").

## Spacing inside a component

Component authors: a layout inside a component (the gap between a button's icon and its label, or
between a picker's controls) reads its [layout channel](../../glossary.md#layout-channel) with a
[scale step](../../glossary.md#scale-step) as its fallback:
`gap: var(--sf-gap, var(--sf-spacing-xs))`. Then `sf-gap-*` on that same element changes it. A
scale step alone (`var(--sf-spacing-xs)`) leaves `sf-gap-*` nothing to change. Spacing explains
what a channel is and when a rule needs a fallback (spacing.md, "Layout channels").
