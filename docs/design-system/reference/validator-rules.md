---
kind: spec
for: [theme, component, content, maintainers]
---

# Validator rules

The rules the system relies on that nothing else checks, each one built. Each has a name, and
flags what breaks it as a [problem](../../glossary.md#problem), or as a
[suggestion](../../glossary.md#suggestion) where it's marked so, with a message in plain terms. Its
reason is in the section named in brackets at the end of its line, so it's written once.

**Where a rule shows:** wherever what it flags can happen, such as the editor.

**Rules that read elements** (a page's [blocks](../../glossary.md#block)). A rule holds anywhere on
a page, unless its description says where.

<!-- begin rule list: no-duplicate-id one-arrangement-per-box no-bleeding-center no-collapse-straight-in-columns no-over-with-placement no-over-in-component require-picture-size require-picture-description require-icon-name valid-heading-class prefer-center-around-video prefer-overlay-on-over prefer-table-for-pinned-headings prefer-pinned-row prefer-plain-box-around-pinned-layout max-hide-show-run -->

- **`no-duplicate-id`**: Two or more elements with the same id, matched exactly (`Intro` and `intro` differ) (page-format.md, "An id is one block's").
- **`one-arrangement-per-box`**: A box with two or more classes that arrange what's inside it, a component block's own classes included (layout.md, "Layout primitives", "One arrangement per box").
- **`no-bleeding-center`**: `sl-center` and `sl-bleed` on one box, a Centre block included (side-margins.md, "A centred column doesn't bleed").
- **`no-collapse-straight-in-columns`**: A layout that collapses in a column of a split, Columns or a grid, with no other container between; one in an inset with none between isn't flagged (responsive.md, "Which box is the container").
- **`no-over-with-placement`**: `sl-over` with `sl-pin-*`, `sl-bleed`, `sl-center` or `sl-row` on one box (placing-over.md).
- **`no-over-in-component`**: `sl-over` on a direct child of a component block (placing-over.md).
- **`require-picture-size`**: A picture with no size of its own: no width and height in its HTML, no aspect ratio with a fit, and not the only block of a frame with both (layout.md, "Layout primitives", "A picture's space before it loads").
- **`require-picture-description`**: A picture with no description (`alt`); an empty one says it's only decoration (page-format.md, "Pictures").
- **`require-icon-name`**: An icon with no name (`aria-label`) in a link, button, heading, list item or table cell that has nothing else for a screen reader to read (page-format.md, "Icons").
- **`valid-heading-class`**: An `sf-heading-*` class on an element that isn't a heading (h1–h6), or two on one heading (text.md, "Headings").
- **`prefer-center-around-video`** (a suggestion): `sl-center` on a video (page-format.md, "Defaults the author can override").
- **`prefer-overlay-on-over`** (a suggestion): `sl-over` without `sf-is-overlay` (placing-over.md).
- **`prefer-table-for-pinned-headings`** (a suggestion): A pinned child of `sl-grid`, `sl-columns` or `sl-row` (scroll-areas.md, "Pinned headings of rows and columns are a table").
- **`prefer-pinned-row`** (a suggestion): A table row with cells pinned to the top or bottom (`sl-pin-top`, `sl-pin-bottom`), one result per row (scroll-areas.md, "A table's row is pinned whole").
- **`prefer-plain-box-around-pinned-layout`** (a suggestion): A pinned layout with a pinned child of its own (scroll-areas.md, "A pinned layout with pinned items of its own goes in a plain pinned box").
- **`max-hide-show-run`** (a suggestion): 100 or more blocks one after another in one box, each hiding or showing by width (responsive.md, "A hidden block leaves nothing behind").

<!-- end rule list -->

**Rules that read CSS**. Each description opens with the CSS its rule holds for.

<!-- begin rule list: no-container-units require-channel-fallback no-width-container no-overflow-hidden no-content-sized-box prefer-theme-color prefer-theme-radius prefer-theme-text -->

- **`no-container-units`**: In any CSS: a container query unit (`cqw`, `cqh`, `cqi`, `cqb`, `cqmin`, `cqmax`) (responsive.md, "Container query units").
- **`require-channel-fallback`**: In any CSS: `var(--sf-gap)` or `var(--sf-padding)` with no fallback as part of a larger value, such as `calc(var(--sf-padding) + 1rem)`; on its own, `var(--sf-padding)` is fine (spacing.md, "Layout channels").
- **`no-width-container`**: In any CSS: making a box a container, which the boxes inside it can query (`container-type` or `container` set to `size` or `inline-size`), or `contain: size`, `inline-size` or `strict`; each stops a box growing to fit its content (docs/design-system/components/README.md, "Avoid containers of your own").
- **`no-overflow-hidden`**: On a box that can hold blocks, such as a card or a list item: `overflow: hidden`, or `hidden` on one axis (`overflow-x`, `overflow-y`, `overflow-inline`, `overflow-block`) (docs/design-system/components/README.md, "Prefer overflow: clip to overflow: hidden").
- **`no-content-sized-box`**: On a box that can hold blocks, such as a card or a list item: CSS that sizes the blocks inside by their content: a flex row; a box as wide as its content (an inline or table display, a float, or `position: absolute` or `fixed`) with no width set; a width or maximum width of `fit-content`, `max-content` or `min-content`; items aligned instead of stretched; or grid columns sized by their content (responsive.md, "Nothing sized by its content is a container").
- **`prefer-theme-color`** (a suggestion): In a block's own inline style or its text's: a fixed colour, such as a hex, `red`, or `rgb()` with no `var()` in it; `transparent` and `currentColor` aren't flagged (page-format.md, "Theme values, or a value of its own").
- **`prefer-theme-radius`** (a suggestion): In a block's own inline style or its text's: a corner size other than 0 (page-format.md, "Theme values, or a value of its own").
- **`prefer-theme-text`** (a suggestion): In a block's own inline style or its text's: a font, text size, line height or letter spacing of its own, or the `font` shorthand; a size in `em` is flagged too (page-format.md, "Theme values, or a value of its own").

<!-- end rule list -->

None of the `prefer-theme-*` rules flags a value that uses a
[custom property](../../glossary.md#custom-property) (`var()`), as it may be the
[theme](../../glossary.md#theme)'s, or a word every property takes, such as `inherit`.
