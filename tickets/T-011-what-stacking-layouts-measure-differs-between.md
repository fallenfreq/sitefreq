---
id: T-011
name: 'What stacking layouts measure differs between page content and the app interface'
epic: Layout
type: bug
state: unstarted
priority:
created: 2026-11-23
completed:
related: []
---

**What stacking layouts measure differs between page content and the app interface**
(parked). In a page, nothing inside a box sized by its contents (a Cluster's item, a
box aligned sideways, a floating box aligned sideways) is measured; in the app, only known
spots are left out and the author gives a box a width
(`docs/design-system/essentials/responsive.md`, "Responsive layouts"). So one component acts
differently in each: a dropdown component in a Cluster on a page would stack its panel by the
page's layout, not its own width; Columns in such a box stack by different boxes in each. A likely
fix, to measure: one rule for both, "nothing inside a box sized by its contents is measured,
except inside a popover, laid out on its own", but as worded it would also ignore a box given a
width inside one, which is the app's way out today (a menu in a box with a width), so it needs
that kept.
