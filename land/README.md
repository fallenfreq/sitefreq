# @sitefreq/land

One lane onto a repo's protected branches, for several people or AI sessions working at once on
one machine. Nobody pushes `main` themselves: each lands their committed work with `land`, and the
turns go one at a time, first come first served. A turn rebases the work onto the newest branch,
runs the repo's own step if asked (a release, say, so its version is worked out on the newest
branch and two can't clash), waits for the repo's checks on GitHub, then moves the branch. A
conflict ends the turn and goes back to whoever landed, never resolved by the lane.

```sh
land                      # land this branch's commits on main
land -- minor --rc        # the same, with these words for main's step
land rc -- 0.4.0-rc.2     # a replace target: rebuilt from its branch, with the step
```

Run it in the background: it waits for its turn and the checks, and prints what happened. It needs
git, Node 24, and GitHub's `gh`, signed in.

## A turn

1. Notes the commit to land: the branch's `HEAD` as the command starts. Uncommitted changes and
   later commits aren't landed. With no words for the step and nothing beyond the target, there's
   nothing to land.
2. Waits for its turn. One queue per repo and target, shared by every worktree of the repo (it lives
   in the repo's git folder). A land that died while waiting leaves the queue at once; a turn whose
   land died is held while its work runs, until its time is up (below).
3. In the lane's own worktree, one per target and kept between turns, never yours: beside the
   repo's main checkout (`<checkout>-land-<target>`), so it never sees a checkout's `node_modules`.
   A **fast-forward** target rebases the commit onto the newest target; a **replace** target
   starts from the newest `from` branch.
4. Runs the step with the words after `--`, appended as they are. The step may commit and must
   leave a clean tree.
5. Pushes to a branch of the turn's own, `land/<target>/<short commit>-<turn>`, waits for the
   `checks` workflow's run that push started, then deletes the branch. Other workflows' runs it
   only names.
6. Runs `beforeMove`, if there is one, with the commit in `LAND_COMMIT`.
7. Moves the target: a fast-forward, or for a replace target a forced push only if the target is
   still where the turn found it. Says `<target> is now <commit> <subject>`.

Any failure leaves the target as it was and your branch untouched; a turn ends as a failure after
`timeLimitMinutes`. The turn runs as a process group of its own: at the time limit, or when land is
stopped (Ctrl-C, `kill`), land ends that group with everything it started, so nothing of a turn
runs once it's over. Ctrl-C while waiting just leaves the queue. A land process killed outright
(`kill -9`) can't end anything, so the queue holds its turn while the group runs, and once its time
is up the next waiter ends the group and takes the turn. A turn ended before its checks finished
leaves its checks branch, which the next turn deletes. After a landing,
rebase onto the target: your commits drop out as already there.

## Settings

`land.config.json` at the repo's root:

```json
{
	"checks": "checks.yml",
	"timeLimitMinutes": 30,
	"targets": {
		"main": { "move": "fast-forward", "step": "pnpm land:release" },
		"rc": {
			"move": "replace",
			"from": "main",
			"step": "pnpm rc:install",
			"beforeMove": "pnpm migrate:staging"
		}
	}
}
```

- `checks`: the workflow file whose run on a commit is the checks a target needs.
- `timeLimitMinutes`: how long a turn may take, 30 if not set. The turn stops waiting on GitHub
  half a minute before, so it can clear its checks branch and say why.
- `targets`: the branches only the lane moves, each `fast-forward` or `replace` (with `from`), and
  optionally its `step` and `beforeMove` commands, run with `sh` in the lane's worktree.

## The pre-push hook

`land-pre-push` refuses a push to any target unless it's the lane's own, so the lane is the only
way in. Call it from the repo's `pre-push` hook (git passes the refs on its input); `git push
--no-verify` skips it in an emergency.

## Limits

- One machine: the queue is a folder. A push from elsewhere meets git's usual refusal.
- Each turn holds the lane through the checks, so about one landing per checks run.
- A turn whose `beforeMove` ran but whose move then failed has done what `beforeMove` does.
- What leaves the turn's process group of its own accord, such as git's background upkeep
  (`git gc --auto`), isn't ended with the turn; it works under git's own locks.
