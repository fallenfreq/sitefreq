---
id: T-149
name: "The validator's warnings underlined in the code view"
epic: Ideas, not decided
type: idea
state: unstarted
priority:
created: 2026-11-01
completed:
related: []
---

**The validator's warnings underlined in the code view** as you type (later;
they show on the blocks once you leave it). Tried: Lezer's HTML parser (`@lezer/html`, 5 KB)
finds each start tag a browser would also start (`<` and a letter); a numbered attribute goes in
each, in a copy, read with `cantKeep.ts`'s reading, which ties each block to its element.
ProseMirror's `findPositions` won't do (it misses a picture at a paragraph's start, and is slow
with many spots); Prettier's reader refuses half-typed code. A check takes about 10 ms at 544
lines, 44 at 2,173, mostly readings leaving already does; one read could serve them all.
