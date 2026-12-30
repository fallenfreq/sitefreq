---
id: T-329
name: Tokens that earn their place
epic: Theme and classes
type: feature
state: unstarted
priority:
created: 2026-12-30
completed:
related: [T-016]
---

## Who it's for and the problem

Theme authors. Some tokens are a good place to tweak a theme without touching its rules; others
make no sense on their own: no one sets them in the editor, a theme creator never needs them, and
changing one may not do what they expect.

The owner (2026-12-30): "I have not mentioned this yet but I want to clean up the use of tokens.
Some make sense and are a place for people to easily tweak a theme without having to mess with more
complex rules but other ones make no sense. They never make sense used in the editor, a theme
creator does not even need to use them so changing one might not even do what you expect. I've been
wondering if a base level that the theme then uses with calc for example might be better.
Transitions are so sensitive that it makes sense to need different transition speeds. On the flip
side, the ranges encourage uniformity which helps make things look better in a lot of cases."

## What it should do

Go through the tokens: keep those a person tweaking a theme would set, and for the rest consider a
base value the theme's rules work out from (with `calc`), while keeping the uniformity ranges give.
T-016 is the first case: how long motion takes.
