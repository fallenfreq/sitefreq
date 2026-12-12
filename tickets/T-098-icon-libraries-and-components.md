---
id: T-098
name: 'Icon libraries and components'
epic: Theme and classes
type: chore
state: unstarted
priority:
created: 2026-11-30
completed:
related: []
---

**Icon libraries and components** (to know before adding icons from other libraries).
Material Symbols is the one set (the whole font, self-hosted); Font Awesome
is left only for the footer's GitHub logo (`BasicFooter.vue`, `FontAwesomeIcon` and its brand
icons). Icons are drawn four ways: `SfIcon` (the app's own names, each mapped to a Material
name, so a name's source could change: the idea of one component for any library),
`MaterialIcon` (any Material name: the nav, toolbar, switch, scroll hint), a span with the font's
class (page content), and `FontAwesomeIcon` directly (the footer). An icon from another library
would go through `SfIcon`, a name mapping to a Material name or an SVG; only the font's setup
(`material-symbols.css`) reads `--sf-icon_scale`, so an SVG would also need drawing larger, and
`SfIcon` and `MaterialIcon` might become one.
