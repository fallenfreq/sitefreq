// One turn on a target (land/README.md, "A turn"), run by land as a process group of its own, so
// everything the turn starts can be ended with it. The session's own worktree and branch are only
// read: the turn works in the lane's own worktree, one per target, kept between turns. Its request
// comes as JSON in its one argument; it exits 0 when the target has moved.
import { existsSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { z } from 'zod'
import { target as targetSchema } from './config.ts'
import { runner, shellWord, TurnFailed, type Runner } from './run.ts'

export const turnRequest = z.strictObject({
	name: z.string(),
	target: targetSchema,
	checks: z.string(),
	commit: z.string(),
	words: z.array(z.string()),
	cwd: z.string(),
	lanePath: z.string(),
	// When the turn stops waiting on GitHub, a little before land would end it.
	deadline: z.number(),
})
export type TurnRequest = z.infer<typeof turnRequest>

// How long a checks run may take to show up after the push.
const RUN_APPEARS_MS = 3 * 60_000

// How long to wait before asking GitHub again.
const RETRY_MS = 10_000

// How often `gh run watch` asks GitHub how the checks are going. Its own default asks every few
// seconds, four requests or more each time (the run, its jobs, its workflow, each job's notes):
// about 2,800 an hour for one watch, measured, when the account has 5,000 an hour for every tool.
// Every 15 s is about 960, so five can overlap, and a land notices its checks at most 15 s late.
const WATCH_INTERVAL_S = 15

const verdict = z.object({ status: z.string(), conclusion: z.string() })
const runs = z.array(
	z.object({ databaseId: z.number(), url: z.string(), workflowName: z.string() }),
)

const say = (line: string) => console.log(`land: ${line}`)

const jsonOf = (text: string): unknown => {
	try {
		return JSON.parse(text)
	} catch {
		return undefined
	}
}

async function turn(request: TurnRequest) {
	const { name, target, commit, words, cwd, lanePath } = request
	const session = runner(cwd)
	session.git('fetch', '--quiet', 'origin')
	const base = target.move === 'replace' ? target.from : name
	const was = session.tryGit('rev-parse', '--verify', '--quiet', `origin/${name}`)

	// The lane's checks branches are its own: one a turn, so any there now are a past turn's.
	for (const line of session
		.git('ls-remote', '--heads', 'origin', `refs/heads/land/${name}/*`)
		.split('\n'))
		if (line) session.tryGit('push', '--quiet', 'origin', '--delete', line.split('\t')[1] ?? '')

	// The lane's worktree, as the last turn left it or new.
	const registered = session
		.git('worktree', 'list', '--porcelain')
		.split('\n')
		.some((line) => line === `worktree ${lanePath}`)
	if (!registered && existsSync(lanePath))
		throw new TurnFailed(
			`${lanePath} is in the way of ${name}'s lane: it isn't the lane's worktree`,
		)
	if (registered && !existsSync(lanePath)) session.git('worktree', 'prune')
	if (!registered || !existsSync(lanePath))
		session.git('worktree', 'add', '--detach', lanePath, `origin/${base}`)
	const lane = runner(lanePath)
	for (const stop of ['rebase', 'cherry-pick', 'merge']) lane.tryGit(stop, '--abort')
	lane.git('reset', '--hard', '--quiet')
	lane.git('clean', '-fd', '--quiet')

	if (target.move === 'fast-forward') {
		lane.git('checkout', '--detach', '--quiet', commit)
		if (!lane.tryGit('rebase', `origin/${name}`).ok) {
			const files = lane.tryGit('diff', '--name-only', '--diff-filter=U').output
			lane.tryGit('rebase', '--abort')
			throw new TurnFailed(
				`${commit.slice(0, 7)} doesn't rebase onto origin/${name}; the files in conflict:\n${files}\nRebase this branch yourself and land again.`,
			)
		}
	} else lane.git('checkout', '--detach', '--quiet', `origin/${base}`)

	if (words.length && target.step) {
		say(`The step: ${target.step} ${words.join(' ')}`)
		lane.shell(`${target.step} ${words.map(shellWord).join(' ')}`)
		const left = lane.git('status', '--porcelain')
		if (left) throw new TurnFailed(`The step left changes it didn't commit:\n${left}`)
	}
	const head = lane.git('rev-parse', 'HEAD')
	if (
		target.move === 'fast-forward'
		&& lane.tryGit('merge-base', '--is-ancestor', head, `origin/${name}`).ok
	)
		throw new TurnFailed(`Nothing to land: origin/${name} has these changes already`)

	// The turn's own branch for the checks: its run is the one this push starts.
	const checksBranch = `land/${name}/${head.slice(0, 7)}-${Date.now().toString(36)}`
	await waitForChecks(lane, request, checksBranch, head)

	if (target.beforeMove) {
		say(`Before the move: ${target.beforeMove}`)
		lane.shell(target.beforeMove, { LAND_COMMIT: head })
	}

	// The move. A replace only if the target is still where this turn found it.
	const to = `${head}:refs/heads/${name}`
	const pushed =
		target.move === 'fast-forward'
			? lane.lanePush('--quiet', 'origin', to)
			: lane.lanePush(
					'--quiet',
					`--force-with-lease=refs/heads/${name}:${was.ok ? was.output : ''}`,
					'origin',
					to,
				)
	if (!pushed.ok) throw new TurnFailed(`${name} wasn't moved:\n${pushed.output}`)
	say(`${name} is now ${lane.git('log', '-1', '--format=%h %s', head)}`)
}

// Pushes `head` to the turn's own branch, waits for the verdict of the repo's checks run that push
// started, then deletes the branch (a turn ended before then leaves it to the next turn). Only the
// run's own verdict fails the turn. GitHub is asked again while it doesn't answer, each new error
// shown, until the run should have appeared, then until the turn's deadline.
async function waitForChecks(
	lane: Runner,
	{ checks: workflow, deadline }: TurnRequest,
	branch: string,
	head: string,
) {
	// Asks until `answered` gives an answer, or fails at `until` with the last thing GitHub said.
	const ask = async <T>(
		args: string[],
		answered: (stdout: string) => T | undefined,
		until: number,
		giveUp: string,
		first?: () => void,
	): Promise<T> => {
		let said = ''
		for (;;) {
			first?.()
			const { ok, stdout, output } = lane.tryGh(...args)
			const answer = ok ? answered(stdout) : undefined
			if (answer !== undefined) return answer
			const now = ok ? `GitHub answered: ${stdout.trim() || 'nothing'}` : output
			if (!ok && now !== said) say(`gh ${args.slice(0, 2).join(' ')}: ${now}`)
			said = now
			if (Date.now() + RETRY_MS > until) throw new TurnFailed(`${giveUp}. Last: ${said}`)
			await sleep(RETRY_MS)
		}
	}
	const ofThisPush = ['--commit', head, '--branch', branch, '--event', 'push']
	const fields = ['--json', 'databaseId,url,workflowName']
	lane.git('push', '--quiet', 'origin', `${head}:refs/heads/${branch}`)
	try {
		const run = await ask(
			['run', 'list', ...ofThisPush, '--workflow', workflow, ...fields],
			(stdout) => runs.safeParse(jsonOf(stdout)).data?.[0],
			Math.min(Date.now() + RUN_APPEARS_MS, deadline),
			`No ${workflow} run appeared for ${head.slice(0, 7)} on ${branch}`,
		)
		say(`Checks: ${run.url}`)
		// The verdict is read after `gh run watch`, which ends when the run does, or on any trouble.
		const { conclusion } = await ask(
			['run', 'view', String(run.databaseId), '--json', 'status,conclusion'],
			(stdout) => {
				const seen = verdict.safeParse(jsonOf(stdout)).data
				return seen?.status === 'completed' ? seen : undefined
			},
			deadline,
			`The checks didn't finish in the turn's time: ${run.url}`,
			() =>
				lane.ghQuietly(
					'run',
					'watch',
					String(run.databaseId),
					'--interval',
					String(WATCH_INTERVAL_S),
				),
		)
		if (conclusion !== 'success')
			throw new TurnFailed(`The checks failed (${conclusion}): ${run.url}`)
		// The others are only named, if GitHub answers.
		const { databaseId } = run
		const listed = lane.tryGh('run', 'list', ...ofThisPush, ...fields)
		const others = listed.ok ? runs.safeParse(jsonOf(listed.stdout)) : undefined
		for (const other of others?.data ?? [])
			if (other.databaseId !== databaseId)
				say(`Not waited for: ${other.workflowName}, ${other.url}`)
	} finally {
		lane.tryGit('push', '--quiet', 'origin', '--delete', branch)
	}
}

try {
	await turn(turnRequest.parse(JSON.parse(process.argv[2] ?? '')))
} catch (error) {
	if (!(error instanceof TurnFailed)) throw error
	console.error(`land: ${error.message}`)
	process.exitCode = 1
}
