# Contributing

## Commits

- Messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):
  `type(scope): heading`, as `fix(editor): the toolbar moves left near the right edge`. A hook
  checks each message against the standard's rules (commitlint, `commitlint.config.js`) and says
  what's wrong.
- The body says why, and holds what the code's comments don't: what was tried, measurements,
  history.
- A commit that does a ticket names it in a footer line: `Refs: T-005`.
- Stage your own files by name. Others may be working on the same branch.

## Dependencies

A site installs the platform's packages (`client`, `api`, `shared`, `design-system`,
`eslint-config`, `tsconfig`) and gets only what each declares, so the versions it runs are the ones the repo
is checked with:

- A package's dependency is an exact version (`pnpm add` writes one, `.npmrc`).
- A library a site shares with the platform is a peer dependency, with a range from the version
  the repo is checked with, written by hand, and a development dependency at that version. The
  list, and why, is in [docs/sites.md](docs/sites.md), "A site's package".
- A development dependency serves only files that aren't shipped (tests, checks, config files):
  lint refuses one in shipped code, type imports included.

## Pushing

A push to `main` that raises the version publishes a release's packages to npm ("Publishing",
below), which can't be taken back; it deploys nothing. So GitHub takes a commit on `main` only once
its checks (`.github/workflows/checks.yml`, about five minutes) have passed on that commit on a
branch, the browser checks among them ("The browser checks", below). A ruleset on `main` holds this; it's set on GitHub, not in the repo. A push to `main` needs
the owner's go-ahead, and pushes go in batches.

Finished work lands on `main` straight away, with no release: `pnpm land` (`land/README.md`), run
from your own worktree, in the background, and you move on. Several sessions land at once without
waiting on or telling each other: they take turns, first come first served, on this machine. A turn
takes your branch's committed work as it is when you start it and, in the lane's own worktree:

1. rebases it onto the newest `main`. A conflict ends the turn and names the files: rebase
   yourself and land again;
2. makes the release, for `pnpm release` only ("Publishing", below);
3. pushes it to a branch of its own, `land/main/<commit>-<turn>`, and waits for the checks, 4–7
   minutes without a release;
4. moves `main` to it and says which commit `main` is now.

Your worktree and branch are left as they are: once it's landed, rebase onto `main` and your commits
drop out as already there. After rebasing onto a release, run `pnpm install`: the type check on
commit refuses versions changed since the last install. A failed turn leaves `main` as it was, and the next one makes the release
afresh. A direct push to `main` is refused by the pre-push hook (`git push --no-verify` skips it,
for an emergency; the ruleset still asks for the checks). `main` doesn't run the checks again: the
commit it takes has passed already.

**The browser checks** (`.github/workflows/browser-checks.yml`) run once a release, not once a
landing: inside the checks run, on a branch that makes a release (it changes `api/src/version.ts`
against `main`), about fifteen minutes over eight machines. On any other branch they pass at once,
and `main`'s ruleset requires their result, "browser checks / browser checks", so a release reaches
`main`, and npm, only once they've passed. A failing one holds the release, and everything landed
with it, until it's fixed: before landing, run the browser checks for what you changed
(`pnpm exec playwright test <files>` from `client/`), or all of them on your branch on GitHub
(`gh workflow run browser-checks.yml --ref <branch>`). One that fails is tried once more, and is
listed as flaky if it then passes. Two of WebKit's are made only on a Mac: `pnpm test:ui` runs them
all.

## Publishing

A site installs the platform's packages from npm, under `@sitefreq`. When a release reaches
`main`, the publish workflow (`.github/workflows/publish.yml`) publishes each version npm hasn't got
yet, by pnpm's own publish, with npm's trusted publishing: GitHub's own sign-in for the run, no npm
token stored, and provenance tying each version to its commit. Then, for a full release, it writes
the starter to its branch (`starter/README.md`). The design system's package carries
the spec's version, so a release that leaves the spec as it was doesn't publish it again. A push
that isn't a release doesn't run it.

**A release**, when the owner says "release": `pnpm release`, from a checkout whose commits are all
on `main` (it refuses otherwise, so nothing unlanded rides along). It's a release of everything on
`main`, landed by its own turn: on the newest `main` the lane works out the kind of change from the
commit messages since the last real release (a `!` or a `BREAKING CHANGE` footer is a breaking
change, a `feat` a minor, anything else a patch), runs `pnpm sitefreq:release` with it, which writes
the new versions and commits them as `chore: release Sitefreq <version>`, and waits for the browser
checks. So the number is worked out when the release lands, never earlier, and two releases can't
take the same one. It refuses when nothing but tickets has changed since the last real release, and
when a commit's message doesn't say its kind (a revert): give the kind then, `pnpm release --
minor`. When the release command needs an answer it can't judge itself (docs/themes.md, "For
maintainers"), it stops and says so: read the change it prints, ask the owner, and run it again with
the answer (`pnpm release -- --spec adds`). Never run the command by hand. The kind is the kind of
change: until launch the versions are 0.x, where a breaking change raises the middle number and
anything else the last. 1.0.0 is for launch, which the command can't reach. Sites that choose to
take a release live by themselves (docs/sites.md, "Going live by itself"); when a release raises the
last change for themes, it re-stamps test-site's own themes, and its output says other sites' own
themes need re-stamping first: tell the owner.

**A pre-release**, when the owner says "pre-release", to look at a change on a site's staging copy
before it goes live: `pnpm release -- --rc` makes the next `-rc.N` (`0.4.0-rc.1`, then
`0.4.0-rc.2`), and a release without `--rc` after it is the real one (`0.4.0`), with whatever landed
since. It refuses when nothing but tickets has changed since the last release of either kind. It's made and landed like any release, as Vue and
Vite make theirs on their main branch, and published under npm's `rc` tag, so a plain install still
gets the last real release. Sites' staging copies take it on their own, through Renovate
(docs/sites.md, "A staging copy"); a live site takes only a real release. A pre-release isn't taken
back: its migrations, and any newer Root or Dark a site took, stay on that site, so one that turns
out wrong is followed by another pre-release or the real release, never dropped. While one is out, a
fix ships the same way: the next release after `0.4.0-rc.1` is `0.4.0-rc.2` or `0.4.0`, never
`0.3.2`. A new package comes in a real release, as npm gives a package's first version its `latest`
tag whatever the tag asked; one nobody installs without its version may come in a pre-release, its
`latest` then the pre-release until the real one (`@sitefreq/land`, owner, 2026-12-28).

**A publish that fails or is cancelled** leaves some of the release's packages out. Run it again
(`gh run rerun <id> --failed`): it publishes from the release's own commit, whatever has reached
`main` since. Not once a newer real release is out, though: npm would make the older one its latest.

**The first time** for a package, done for the six on 28 December 2026 with 4.2.0: a trusted
publisher can be set only for a package npm already has, and a new one lapses unless it publishes
within 2 days, so the first version is published by hand and the next by the workflow, the same
day.

1. The npm account has two-factor sign-in (npm requires it to publish), and the `@sitefreq`
   organisation.
2. Sign in from outside the repo (`cd ~ && npm login`): inside it, the repo's settings refuse npm.
3. Make the release, push it to a branch and wait for its checks. In a clean checkout of that
   commit: `pnpm install --frozen-lockfile`, then `pnpm sitefreq:publish --no-git-checks` in a
   terminal, as npm waits there for the two-factor approval in the browser (tick its five-minute
   box, or each package asks again). These versions have no provenance.
4. In those five minutes, for each package:
   `npm trust github @sitefreq/<name> --file publish.yml --repo fallenfreq/sitefreq --allow-publish --yes`
   from outside the repo.
5. Push the release to `main`, once npm shows every version (`npm view @sitefreq/<name>@<version>`):
   the workflow finds them all there. Then make a patch release and push it: the workflow publishes
   it, its first real test.

## The outside-site check

Every check above runs inside the repo, where packages reach each other's source. The last steps
of the checks install the packed archives (`pnpm sitefreq:pack`) into a copy of test-site outside
the repo, as a site installs a release, then build it, run its tests, start it with the shipped
commands, open its first page in Chrome and make one of its own calls; then the same for the starter
(`starter/README.md`), short of starting it. The copy has no lockfile: it gets what a new site would get that day, so
a library release that breaks a site shows on the next push. Type checks that the shipped types
refuse a wrong use and hand back nothing typed `any` are test-site's `*.test-d.ts` files.

To run it on your machine, stop test-site's checks' server first (both use port 8789), pack, then:

```sh
node scripts/outside-site.mjs <a folder outside the repo>
```

and the steps after `pnpm sitefreq:pack` in `.github/workflows/checks.yml`, with that folder for
`$RUNNER_TEMP/outside-site`. The script empties an earlier copy first, and refuses a folder
holding anything else.

## Tickets

- The open work is in `tickets/`, one file per ticket; `tickets/README.md` gives the fields.
- One ticket per piece of work. Each type has a template (the `writing-tickets` skill).
- A finished ticket isn't deleted: in the commit that does it, its `state` becomes `done` and
  `completed` gets the day.
