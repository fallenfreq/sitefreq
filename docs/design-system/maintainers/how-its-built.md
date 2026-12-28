---
kind: built
for: [maintainers]
---

# How it's built

Which code does what in the design system, and why it's built that way: which themes are
written, the fixed `sl-` layout CSS and collapse, a document in an inset and the parts the layout CSS keeps to itself, component
blocks, high contrast, scroll areas, and a page's form underneath.

**Which themes are written** is the site's list of enabled themes (`enabled_themes`), each with
the release of it that's on, in its order; an installed release not on it writes nothing, so
installing one changes no page. Where
themes start is decided in one place (`whereThemesStart` in `api/src/domain/generateCss.ts`):
each theme is written in list order inside its class (`@scope`), so the order settles two themes'
classes on one element. The first is the main theme, written for `:root` as well as its class
(`@scope (:root, .theme-root)`): the page needs no class. The others stop at the main theme's
class (`@scope (.theme-dark) to (.theme-root)`), so it starts afresh. A theme's tokens go on its
own root and every theme root inside its scope, so at each one the nearest theme's tokens are
worked out again; inherited values are passed down finished, so a token set from another
(`--sf-primary: var(--sf-primary-4)`) would otherwise keep the page's. For the same reason the
page's base look (text colour, background, type: `elementDefaults`) goes on `body` and every themed
element but `<html>`, where it would change what `rem` is. The classes and the editor's
options come from every enabled theme's tokens, one a name (`enabledTokensOf` in
`api/src/domain/themeTokens.ts`, built and stored with the stylesheet), so a token only a later
theme sets has them too. What the stylesheet says about themes (which are on, and the light and
the dark one: docs/themes.md, "What relies on a theme") is worked out once by its build
(`publishedThemesOf` in `api/src/domain/stylesheetBuilder.ts`), which writes it into the stylesheet and returns it to be
stored beside it, so the two can't disagree. The list is replaced whole, in one batch (`setEnabledThemes` in
`api/src/domain/themes.ts`), with the site's light and dark themes (docs/themes.md, "Light and dark"). Its rules (`api/src/domain/enabledList.ts`) refuse two releases of
one theme, a theme with no class and two enabled themes with one class: the class names the theme,
not the release, so installed themes may share one. They also refuse a child theme before its
parent: a child's look is mostly its parent's rules, which apply only inside the parent's area, so
the main theme never has a parent. And they refuse a child whose parent's release that's on is
outside the versions the child works with (its file's `parent.versions`), naming both versions: a
child reads its parent's parts and made properties by name, so it stays on whichever release of
its parent is on, within that range.

**The `sl-` classes' CSS** (layout.md) is fixed, written by the generator after the themes'
rules, which still win a tie with it, being scoped: what each class does (`api/src/domain/css/slLayout.ts`), image fit
(`slObject.ts`), classes together (`slCombined.ts`), and collapse (below). The class names are
in the DB vocabulary. The shapes and the fills that size a picture are listed once in
`design-system/layouts.ts` (`SHAPES`, `FILLS`), which the fixed CSS and the validator read.

**Collapse's CSS** (responsive.md) is generated from the site's collapse widths (the collapse layer in
`generateCss.ts`); the lists it reads are in `design-system/layouts.ts` (`COLLAPSE_HOSTS`, `COLLAPSE_PREFIX`,
`COLLAPSING_LAYOUTS`, `COLUMN_LAYOUTS`, `HIDE_PREFIX`, `SHOW_PREFIX`) and `slLayout.ts` (`SIZED_BY_CONTENT_SELECTOR`,
`widthBands`). The widths split a box's width into bands, each listing the classes hidden in it
(`widthBands`); hiding, block spacing and dividers are all written once per band from that one
list, so they agree. The bands sort the widths by number, which is why
they share one unit (`collapseThresholds.ts` refuses another). Each block looks back past
hide/show blocks for a shown one, which is why a long run of them is slow to restyle.

A page puts two boxes between the inset and the blocks (side-margins.md, "A document in an
inset"), so it works differently underneath
(`slLayout.ts`, `slCombined.ts`). The box the document is mounted in wears `page-content`
and must be the inset's own child; the document wears `page-document`. `PageContent` draws both;
a component that uses TipTap's `EditorContent` adds `page-content` itself, and the editor's
`page-document` (its `editorProps`). The document pads itself to the line. A bleeding block
pulls out of that padding to the width of the box around the document, which is
measured. A block that is both `sl-center` and `sl-bleed`, a Centre block set to bleed
included, goes edge to edge where it reaches the edges instead of staying centred, and sits at
the start where something stops it. That combination isn't supported (validator-rules.md,
"no-bleeding-center").

**The fixed CSS's own parts.** The layout rules (`slLayout.ts`, `slCombined.ts`) pass five
`--sfx-` parts among themselves; no theme sets or reads them:

| Part                 | Says                                                        | Set by                                                                                                                                                                             | Read by                                                     |
| -------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `--sfx-inset-margin` | the margin before an inset's line                           | `sf-depth-1` to `-3` + `sl-inset`; a bleeding inset inherits it (one bleeding from inside a column only in an inset; a raised one there takes `--sfx-bleed-line` while it reaches) | `sl-inset`, `sl-inset-line`, a document (descendants)       |
| `--sfx-inset-width`  | where an inset's content column stops                       | `sl-inset` (the page width; none, a very large length, for a chrome inset); a bleeding inset inherits it (from inside a column, as above; a raised one there has none)             | the same                                                    |
| `--sfx-bleed-width`  | the width a box bleeds to from inside a column              | an inset holding a box that bleeds deeper than its children, and a document in an inset (measured); 0 past a box a bleed doesn't pass                                              | a bleeding box in a stack, a collapsed layout or a document |
| `--sfx-bleed-line`   | that inset's line, as a length                              | the same                                                                                                                                                                           | a bar's or a full-bleed box's line there                    |
| `--sfx-bleed-min`    | the minimum width a box bleeding from inside a column keeps | `auto` on a layout that collapses while side by side (its items keep their automatic minimum); unset elsewhere, so the box's minimum is `--sfx-bleed-width`                        | that box                                                    |

`--sfx-inset-margin` is set by layout rules and read by descendants rather than the same element:
a chrome box that is also an inset publishes its padding as the margin for everything inside it,
so nested insets and `sl-inset-line` elements share its line. Unlike the layout channels it is
deliberately inherited — lining up with the nearest inset is the point. With no inset above,
readers fall back to the page margin. The inset compounds are per-bundle (which parts.md, "Bridges", warns against) only in naming which
classes own padding; the value comes from the padding contract, not a hard-coded token.

**Component blocks** (docs/design-system/themes/README.md, "Rules are written for the page's
HTML"): each rule is rewritten by `throughNodeViews` (`api/src/domain/css/nodeViewSelectors.ts`),
used through `forBlocks` in `slLayout.ts`. A layout's content box steps aside in `nodeViews.ts`.

**High contrast** (docs/design-system/themes/README.md, "High contrast"): the fixed rules are
`api/src/domain/css/highContrast.ts`, which the generator writes last.

**Scroll areas.** `useScrollOverflow` (`client/src/composables/useScrollOverflow.ts`) measures a
scroll area and says which sides have content hidden past them; a component binds its four
answers as `sf-is-overflow-*` on the scroll area.

**Pair properties** (colour.md, "Pair properties"): the generator's colour class resets the pair
property: otherwise, with no alpha class, the colour takes whatever alpha it inherits or another
rule sets.

**A page's form, underneath** (page-format.md):

- Text's looks are one TipTap mark, its text style (`textStyleMark.ts`): a setting for each look,
  holding its slot's name (`danger`, `2`), and `style`, a look written as a value. With a mark per
  look, the first to read a span would keep only its own looks: a colour and a font would lose
  the font.
- Formatting or a span block is decided by one function, `isTextLooks` (`client/src/editor/textLooks.ts`).
- Looks inside looks: ProseMirror's reading stands, and puts a span block's outer looks on the
  block. A pick takes the property it sets out of the style (`setTextLooks`).
- A block's own look is never one of its settings (`ownLook`). Nor is what a block draws from its
  settings, such as a to-do item's tick box or a table's column list: their node views draw them.
- Content renders through TipTap in the editor. A published page is drawn without an editor, from
  the same extensions (`client/src/editor/pageRenderer/`, set up for the app in
  `publishedPage.ts`): ProseMirror's serializer with each block's own look, then Vue's elements,
  so a component block is its Vue component. The editors don't inject TipTap's stylesheet: its
  text rules are fixed CSS (`documentText.ts`), the only ones both draw with, and its editing
  rules are the app's (`tiptap-editing.css`).
- How a document's blocks sit is fixed CSS in `api/src/domain/css/` (the space between blocks in
  `blockSpacing.ts`, a video's default in `embeds.ts`; the video's one box is
  `youtubeExtension.ts`), so it can read the one list of layouts that space their items with a gap
  (`GAP_LAYOUTS` in `design-system/layouts.ts`, which the validator reads too).
- Which properties set a corner is one list, `shared/corners.ts`, read by the Corners tool and
  `prefer-theme-radius`.
