---
id: T-013
name: 'Pictures and shapes'
epic: Layout
type: bug
state: unstarted
priority:
created: 2026-10-18
completed:
related: []
---

**Pictures and shapes.**

- In Chrome, a picture with a shape in a row that stretches stretches to the row's height;
  WebKit keeps the shape.
- In WebKit, an image set to cover fills a shaped box's whole height, padding included, so a
  plain box grows by its padding and a Card clips the image.
- In WebKit, a picture with a shape and no fill, as wide as its pixels or narrower than its
  column, ignores the shape (Chrome keeps it).
- In WebKit, a box with a shape that clips (a Card) holding more than fits keeps its shape and
  cuts the rest off; Chrome grows it to fit, as CSS says to.
- In WebKit, a picture covering its Card is 32px taller than the Card's inside once loaded.
  Not looked into.
