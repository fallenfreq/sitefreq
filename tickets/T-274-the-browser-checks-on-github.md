---
id: T-274
name: 'The browser checks on GitHub'
epic: Small clean-ups
type: chore
state: started
priority:
created: 2026-12-27
completed:
related: [T-229, T-257, T-258, T-339]
---

## What happens

GitHub runs lint, formatting, the build, the type checks, the quick tests and the packing for every branch
pushed (`.github/workflows/checks.yml`), but not the browser checks (`pnpm test:ui`). Those run only on a
maintainer's own machine, so a push can reach main with one failing. A full run is about 1,800 checks: 13 to 25
minutes on the owner's Mac, which it takes over, and two at once make checks fail for want of time.

## What should happen

A branch's browser checks run on GitHub, in Chrome and WebKit, and main takes a commit only once they've passed.

## To settle first

- **Time:** split across several machines (Playwright's shards), so that a push doesn't wait long.
- **Cost:** the repository is public; check what GitHub gives such a one.
- **Linux:** it draws text and controls differently from a Mac, so checks that measure may differ, and WebKit there
  is further from Safari.
- **Checks that fail now and then:** each would hold up a push. T-257 (the contrast check) comes first.
- **Whether every push runs all of them**, or a push of only tickets and docs runs none.

## Found (trials, 2026-12-27)

- **Cost:** none. GitHub's standard machines are free and without a limit on minutes for a public repository, 20 jobs
  at once.
- **Linux, not GitHub's Macs:** three of four Mac jobs were cancelled after 15 minutes for want of a machine, and the
  fourth took 21 minutes for the checks Linux did in 12.
- **Time:** on 4 Linux machines 13 minutes; on 8, mostly 9 to 13, the quickest of the 8 done in about 5. In one run fetching
  WebKit took over 10 minutes on two of them.
- **35 of 1,872 checks failed there; all pass on the owner's Mac.** With longer waits (20 seconds for a thing to show, 90
  for a check), 25. Why:

| Failing                                                                                                                                                         | Cause                                                                                                                                                                                                                                   | Done                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| A panel's place (`anchorFallback.spec.ts`)                                                                                                                      | A tooltip opens under the resting mouse, so two boxes are open                                                                                                                                                                          | The check looks for the panel it opened (T-258)                                    |
| "undo in the code view undoes only the code"; "Enter at the start of a paragraph and typing after it undo together"                                             | Keys more than half a second apart are two undo steps                                                                                                                                                                                   | The page's clock is held still, so keys count as pressed together (`holdClock`)    |
| "ids the author gives are kept"                                                                                                                                 | The drag handle is still beside where the last page's block was, or gone, as the mouse hasn't moved                                                                                                                                     | It moves the mouse over the block first, as a person does                          |
| Typed words in the wrong place (`app.spec.ts`)                                                                                                                  | The editor puts its cursor in 0.15 to 0.3 seconds after it can be typed in                                                                                                                                                              | It waits for that                                                                  |
| Contrast numbers (`themeStates.spec.ts`), and a block's size and nothing sticking out sideways in WebKit, all in the test theme                                 | Linux has no Georgia, and its stand-in is wider                                                                                                                                                                                         | The test theme uses Lora, which the page loads, and the checks wait for it         |
| High contrast colours in Chrome                                                                                                                                 | Linux draws letters with coloured edges, which the check counts as other colours                                                                                                                                                        | Chrome starts with that off                                                        |
| The demo page's layout in WebKit                                                                                                                                | Inline code sits a pixel lower                                                                                                                                                                                                          | Not checked there: Chrome's is, and a Mac checks WebKit's                          |
| A site's first page in WebKit                                                                                                                                   | WebKit there logs that it doesn't know `interactive-widget`                                                                                                                                                                             | The check lets that line pass                                                      |
| The theme states page's changes; /admin's pages                                                                                                                 | They take more than 5 seconds, the first at times more than 20, as the page measures contrast meanwhile                                                                                                                                 | Longer waits on GitHub, and longer still for the first                             |
| A panel placed again when the page stops scrolling, in WebKit                                                                                                   | Not known. Once the check has pinned the page, the app places the toolbar as far off as the page was scrolled, in about a third of tries there; pinning it another way did the same. Not seen on a Mac, and the app never pins its page | Not checked there: a Mac checks it                                                 |
| Publishing over themes changed elsewhere (`themesPage.spec.ts`), in WebKit                                                                                      | The page found the change by itself before Publish was pressed                                                                                                                                                                          | The change comes as Publish is pressed                                             |
| A line kept clear of the bars as the cursor moves up                                                                                                            | ProseMirror scrolls to a cursor only if it reads it within 50 ms of its key                                                                                                                                                             | The clock is held still there too                                                  |
| A rebuild after an update; a visitor sent to sign in, twice over                                                                                                | The check read the page once, or went on, before the last thing had finished                                                                                                                                                            | It waits for that                                                                  |
| Now and then a page never opens, in WebKit (`pageFrames.spec.ts`, `themesPage.spec.ts`)                                                                         | Ours: a toast that couldn't be shown threw, and its error became one more toast, which couldn't be shown either, without end. Met as a page was left, whose code WebKit can still run                                                   | A toast that can't be shown is logged, never one more toast                        |
| A press on a row far down a long menu does nothing, in WebKit ("Wrap selection keeps the blocks…", "the toolbar's Language picker…", "an icon isn't read out…") | Ours: a menu scrolled while it faded in went back to its top as the fade ended, as its limit was lost for a moment                                                                                                                      | The limit has a fallback (`SfPopover.vue`), and a check scrolls a menu as it opens |
| "a call the server never answers fails after 30 seconds"                                                                                                        | The clock ran on after Save was pressed                                                                                                                                                                                                 | It's moved on to a set time after the press                                        |
| "a new page frame opens with the nav…"                                                                                                                          | It pressed before the editor had put its own cursor in, which took the place of what was pressed                                                                                                                                        | It waits for that                                                                  |
| "a web address is used from there…" (`pictures.spec.ts`)                                                                                                        | The picture box takes the keys a frame after it opens, by when the check had filled in the address, so its Enter went to another field                                                                                                  | It waits for the box to take them                                                  |

On GitHub a check that fails is tried once more, and listed as flaky if it then passes: one to look into.

**Known limits:**

- The two WebKit checks not made on GitHub are made only when someone runs `pnpm test:ui` on a Mac.
- "a page goes back where it was scrolled" fails now and then in WebKit (3 times in the last 8 full runs) and passes on
  its second try: after a reload the page stays at its top. Most likely the page takes over the second it's given
  (`client/src/router/pagePlace.ts`); not proved.
- "a store refused as out of date says nothing" gives a message a second to show, so on a very slow machine it could
  miss one.
- Somefreq's own browser checks aren't part of this.

**Accepted** (owner, 2026-12-28), as people don't meet them, or not so that it matters:

- With the mouse still on a block, a change above it hides its drag handle until the mouse moves. Reaching for the
  handle moves it.
- Someone typing in the first moment after the editor appears, on a slow computer, has their cursor moved.
- On the theme states page a cell wider than its room gets no contrast number, nor now and then one in the last column.

## Left

Superseded by T-339 (2026-12-31): the browser checks run once a release, inside the checks run, and `main`'s ruleset
requires their result, "browser checks / browser checks", which passes at once on a branch that makes no release, a
tickets-only one included. What's left of this ticket is T-339's to finish: the owner adds that required check once
a land branch has shown its name.
