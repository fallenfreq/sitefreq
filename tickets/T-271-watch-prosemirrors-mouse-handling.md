---
id: T-271
name: "Watch ProseMirror's own mouse handling, and drop our fixes for it when we can"
epic: Editor
type: chore
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-020, T-255, T-272]
---

## Why

From 1.43 (November 2026) ProseMirror follows the mouse itself; the browser did before. We're on 1.45.0.
It made two drags work in Chrome that selected nothing: back over an icon that ends a line, and across a
component block (T-020). It also brought faults. The owner chose to stay on it (2026-12-27): text that can't
be selected is worse than a click that selects a little when the mouse moves. ProseMirror has mended several
faults of its own in this since 1.43, so more may go by themselves.

## With each ProseMirror or TipTap update

Read both changelogs for the mouse, the selection, focus and scrolling. Then:

1. Take each of our fixes out and run its checks (`client/e2e/editor.spec.ts`). If they pass, it goes.

    | Our fix (`client/src/editor/extensions/`) | What it's for                                                                 | Its checks                                                                  |
    | ----------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
    | `cursorBeforeFocus.ts`                    | A click back into the editor in Safari scrolled, or typed at the page's start | "a click back into the editor", "a word selected before leaving the editor" |
    | `pressKeepsPage.ts`                       | A click on a line half off the screen moved the page and could select text    | "a line half off the screen"                                                |

2. Try the faults below, and take off the list what's mended.

TipTap has copies of its block commands in our code, so each update also compares those
(`client/test/blockCommands.test.mjs` says how). Last done for TipTap 3.35.3 (T-272, 2026-12-27): nothing in it
touches the mouse, and both fixes are still needed.

## Known and left

- **A click in the space just above a block, the mouse moving 1px**, can select the start of the block's
  line: 7 of 20 such clicks in Chrome and in Playwright's WebKit, none before 1.43. The press puts the cursor
  in the block, our floating toolbar moves above it, under the mouse, and ProseMirror takes the toolbar's
  place for the mouse's. If it's ever a bother: the toolbar and the drag handle don't catch the mouse while
  it's pressed in the page.
- **The same between two blocks at the edge of the screen**, where the page also moves: `pressKeepsPage.ts`
  covers lines of text, not the space between blocks.
- **A drag held still at the window's edge** no longer goes on scrolling in Chrome; it scrolls as the mouse
  moves.
- **A drag that starts on a line cut off by the window's bottom** doesn't scroll until the mouse leaves that
  line, and one along a long line in a box that scrolls sideways doesn't scroll the box. Both are
  `pressKeepsPage.ts`'s.
- **A click on the frame of a Card that starts the page**, from outside the editor, goes to where the cursor
  was. Older than 1.43.

None is reported to ProseMirror yet.
