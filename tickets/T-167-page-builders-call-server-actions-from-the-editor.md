---
id: T-167
name: 'Page builders call server actions from the editor, without code'
epic: 'Ideas, not decided'
type: idea
state: unstarted
priority:
created: 2026-12-13
completed:
related: [T-166]
---

The owner's idea (2026-12-13), for much later: a page builder makes a button (or a form) call a
server action from the editor, without writing code. Where those actions come from is open: the
platform's own general ones that anyone can use (store a record, send a message), the ones a site
adds (T-166), or ones a component from the component store brings with it. No-code tools work
this way: Webflow's Logic, Bubble's workflows, Retool's queries.

It rests on T-166: a component that's sold or shared with its own server side (as the map demo
has) needs the same thing a site does, a way to hand its calls and tables to the platform. T-166's
design should suit that case as well, not only a site.
