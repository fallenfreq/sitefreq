---
id: T-317
name: 'One way to save work that can be lost'
epic: Editor
type: chore
state: done
priority:
created: 2026-12-29
completed: 2026-12-29
related: [T-304, T-315]
---

## Who it's for and the problem

Anyone who edits something and presses Save. The page editor has worked out what saving needs, but in its
own code, so each new page that saves is written again and misses some of it (owner, 2026-12-29: "the same
things that come up over and over again"). Read from the code, 2026-12-29:

| Page     | Asks before leaving | Back and Forward while it asks | Saved by someone else meanwhile |
| -------- | ------------------- | ------------------------------ | ------------------------------- |
| Editor   | yes                 | the address stays right        | asks "Save over it?"            |
| Pictures | yes, its own code   | not handled                    | doesn't apply                   |
| Account  | no: edits are lost  | doesn't apply                  | sends only the fields changed   |
| Data     | T-304, not built    | T-304, not built               | T-304, not built                |

## What it should do

- The editor's rules move into shared code: leaving with unsaved work asks first, waits for a save under
  way, and keeps Back and Forward right; a save made from an old version asks before saving over it; a
  save sent again after a lost answer is taken.
- Each page says only what's its own: whether something is unsaved, how it saves, and the words of its
  questions. All are required by its type, so a page can't leave one out by accident.
- The server's rule for taking a save is shared the same way.
- The editor, Pictures and Account use it, and Data from the start (T-304). The editor behaves as now:
  its checks in `client/e2e/app.spec.ts` pass unchanged. Account asks before leaving, which is new.

## Not in it

- Themes: their unpublished changes are kept when the admin leaves, and are published or discarded, so
  nothing is lost.
- A list's Rename and Change slug: one question, saved at once.
