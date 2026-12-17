---
id: T-195
name: "The code view's own form"
epic: 'Ideas, not decided'
type: feature
state: unstarted
priority:
created: 2026-12-17
completed:
related: [T-083]
---

**Who it's for and the problem.** The code view shows a page as standard HTML, so a block that
writes tags inside itself shows them: a table's `<tbody>`, a code block's `<pre><code>`. A rule
reading the page can't tell those from tags an author wrote. The owner raised (2026-12-17) showing
each block as one tag of its own instead, as a component block is: simpler to read and check, but
HTML pasted from outside would then need converting, and a converter is planned but not now.

**What it should do.** Not decided: weigh one tag per block against standard HTML, with the
converter. T-083 keeps standard HTML and doesn't depend on the choice.
