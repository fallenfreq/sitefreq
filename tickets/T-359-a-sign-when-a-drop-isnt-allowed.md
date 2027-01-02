---
id: T-359
name: "A sign when a drop isn't allowed"
epic: Ideas, not decided
type: idea
state: unstarted
priority: low
created: 2027-01-02
completed:
related: [T-059]
---

Dragging a block where it would go nowhere shows no drop line, and letting go does nothing, but the
pointer still looks as if the drop will work. An idea only (owner, 2027-01-02).

It's rare, as a block goes to the nearest place that holds it. Measured in Chrome: a paragraph and a
list item selected together (no one place holds both), a Card into itself, and a block to where it
already is.

One way: tell the browser the drop isn't allowed whenever there's no line
(`dataTransfer.dropEffect = 'none'`), so it gives its own sign. How that looks on each system has to
be seen by a person: the browser checks can't show the pointer.
