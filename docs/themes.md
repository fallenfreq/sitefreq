---
kind: app
for: [theme, maintainers]
---

# Themes on Sitefreq

A [theme](glossary.md#theme) on Sitefreq follows the design system's rules for themes
(docs/design-system/themes/README.md), and Sitefreq holds each of its rules in one of a few shapes.

## The shapes a rule takes

A theme's rule on Sitefreq picks out the elements it styles in one of these ways, and no other:

| It styles                                                                                                                      | Example                         |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| Elements wearing one or more [vocabulary](glossary.md#vocabulary) classes                                                      | `.sf-loudness-3.sf-on-selected` |
| An element a rule may name (docs/design-system/themes/README.md, "What a rule styles"), wearing one or more vocabulary classes | `button.sf`, `a.sf-button`      |

Either can also say where the element is, by one other element's classes:

| Only where                                                        | Example                                |
| ----------------------------------------------------------------- | -------------------------------------- |
| It's inside an element wearing one or more vocabulary classes     | `.sf-depth-1 th.sf`                    |
| One of its children wears one or more vocabulary classes          | `.sl-scroll-frame:has(> .sl-scroll-x)` |
| Something anywhere inside it wears one or more vocabulary classes | `.sf-is-overflow-top:has(.sl-pin-top)` |

Either can also style the element's `::before`, `::after` or `::placeholder` in place of the
element, and apply only while the element has keyboard focus (docs/design-system/themes/README.md,
"What a rule styles").

Only one other element: the spec lets a rule name several (`.sf-depth-1 .sf-boundary th.sf`), and
Sitefreq holds none of those.

Every rule in these shapes is rewritten for the page's HTML (docs/design-system/themes/README.md,
"Rules are written for the page's HTML").

## A theme's parts in the stylesheet

A theme file names its parts plainly (`fill-color`). The stylesheet writes each one as a [custom
property](glossary.md#custom-property) named after the theme's class, `--sfp-<theme class>_<name>`:
our [root theme](glossary.md#root-theme)'s `fill-color` is `--sfp-theme-root_fill-color`.

Why: each theme names its parts freely, and themes stack, so two themes may both have a
`fill-color`. The class keeps each theme's parts apart, and a theme built on another still sets its
parent's parts by their plain names. The underscore is there because neither a class nor a part's
name can hold one: with a hyphen, `theme-root` and `fill-alpha` would meet `theme-root-fill` and
`alpha`.
