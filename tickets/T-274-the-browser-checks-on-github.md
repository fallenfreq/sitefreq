---
id: T-274
name: 'The browser checks on GitHub'
epic: Small clean-ups
type: chore
state: started
priority:
created: 2026-12-27
completed:
related: [T-229, T-257, T-258, T-282, T-283, T-284]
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
- **Time:** on 4 Linux machines 13 minutes; on 8, 9 minutes, the quickest of the 8 done in under 5.
- **35 of 1,872 checks failed there; all pass on the owner's Mac.** With longer waits (20 seconds for a thing to show, 90
  for a check), 25. Why:

| Failing                                                                 | Cause                                                                            | To do                                         |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------- |
| A panel's place (`anchorFallback.spec.ts`)                              | A tooltip opens under the resting mouse, so two boxes are open                   | T-258                                         |
| "undo in the code view undoes only the code"                            | Letters typed over half a second apart are two undo steps                        | The check types one letter                    |
| "ids the author gives are kept"                                         | The drag handle is gone                                                          | T-282                                         |
| Typed words in the wrong place (`app.spec.ts`)                          | The editor moves the cursor as it opens                                          | T-283                                         |
| Contrast numbers (`themeStates.spec.ts`), test theme                    | The cell is wider than its room                                                  | T-284                                         |
| A block's size, and nothing sticking out sideways, test theme in WebKit | Linux has no Georgia, and its stand-in is wider                                  | The test theme names a font the checks bring  |
| High contrast colours in Chrome                                         | Linux draws letters with coloured edges, which the check counts as other colours | Turn that off as Chrome starts; not tried yet |
| The demo page's layout in WebKit                                        | Inline code sits a pixel lower                                                   | Linux's own accepted layout                   |
| A site's first page in WebKit                                           | WebKit there logs that it doesn't know `interactive-widget`                      | The check lets that line pass                 |
| The theme states page's changes; /admin's pages                         | They take more than 5 seconds                                                    | The longer waits                              |

The trial is the branch `t274-browser-checks-trial`, never to be merged.
