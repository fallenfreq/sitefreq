---
id: T-106
name: 'A racing check'
epic: Small clean-ups
type: chore
state: done
priority:
created: 2026-12-02
completed: 2026-12-17
related: []
---

**A racing check:** "a picker taller than its limit fades where there is more"
(`editor.spec.ts`) reads the fade the moment the picker's first row shows, but a script turns
the fade on after layout, about a frame later (measured). It failed 4 in 5 in Chrome
on a slowed Mac (8% battery), never on mains power. Fix: wait for it (`expect.poll`), as the
check's "the fade moved" does.
