// What land does around a turn: checks there's something to land, waits for the turn, runs it as
// a process group of its own (turn.ts), and ends that group, with everything it started, at the
// turn's time limit or when land is stopped. One path either way: the group is ended, the turn
// process exits, the turn is given up. The queue holds the group's name and deadline, so a land
// killed outright (which can't end anything) is ended by the next waiter once its time is up.
import { spawn } from 'node:child_process'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readConfig } from './config.ts'
import { endGroup, groupAlive, signalGroup, startOf, type Named } from './processes.ts'
import { Queue } from './queue.ts'
import { runner, TurnFailed } from './run.ts'
import type { TurnRequest } from './turn.ts'

export interface Request {
	cwd: string
	target: string
	words: string[]
	say: (line: string) => void
}

const TURN = fileURLToPath(new URL(`./turn${extname(import.meta.filename)}`, import.meta.url))
const SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const
const CLEAN_UP_MS = 30_000
const EXIT_CODES = { SIGHUP: 129, SIGINT: 130, SIGTERM: 143 } as const
const exitCodeOf = (signal: (typeof SIGNALS)[number]) => EXIT_CODES[signal]

// Lands, or throws TurnFailed; gives the exit code.
export async function land({ cwd, target: name, words, say }: Request): Promise<number> {
	// Stopping land: while it waits, it just leaves the queue; during the turn, it ends the turn's
	// group and the turn ends as it would at its time limit.
	const now: { queue?: Queue; group?: Named; stopped?: (typeof SIGNALS)[number] } = {}
	for (const signal of SIGNALS)
		process.on(signal, () => {
			now.stopped = signal
			if (now.group === undefined) {
				now.queue?.leave()
				process.exit(exitCodeOf(signal))
			}
			void endGroup(now.group)
		})

	const session = runner(cwd)
	const root = session.git('rev-parse', '--show-toplevel')
	const config = readConfig(root)
	const target = config.targets[name]
	if (!target)
		throw new TurnFailed(
			`No target ${name} in land.config.json (it has ${Object.keys(config.targets).join(', ')})`,
		)
	if (words.length && !target.step)
		throw new TurnFailed(`${name} has no step to give ${words.join(' ')} to`)

	const commit = session.git('rev-parse', 'HEAD')
	const branch = session.git('rev-parse', '--abbrev-ref', 'HEAD')
	session.git('fetch', '--quiet', 'origin')
	if (!words.length) {
		if (target.move === 'replace')
			throw new TurnFailed(`Nothing to land: ${name} takes a step's words`)
		if (session.tryGit('merge-base', '--is-ancestor', commit, `origin/${name}`).ok)
			throw new TurnFailed(
				`Nothing to land: origin/${name} has ${commit.slice(0, 7)} already`,
			)
	}

	// The lane's worktree goes beside the repo's main worktree (git lists it first), never inside a
	// checkout, where Node's and TypeScript's lookups would reach the checkout's node_modules.
	const main = session
		.git('worktree', 'list', '--porcelain')
		.split('\n')[0]
		?.replace(/^worktree /, '')
	if (!main) throw new TurnFailed('git named no main worktree')
	const common = session.git('rev-parse', '--path-format=absolute', '--git-common-dir')

	const queue = new Queue(`${common}/land/${name}`, `${root} (${branch})`)
	now.queue = queue
	say(`Waiting for a turn on ${name}…`)
	await queue.take(({ ahead, holder }) => {
		const by = holder
			? `${holder.who}, since ${new Date(holder.since).toLocaleTimeString()}`
			: 'no one'
		say(ahead > 0 ? `${ahead} ahead in the queue` : `Next; the turn is held by ${by}`)
	})
	say(`Your turn on ${name}.`)

	const limitMs = config.timeLimitMinutes * 60_000
	const endsAt = Date.now() + limitMs
	const request: TurnRequest = {
		name,
		target,
		checks: config.checks,
		commit,
		words,
		cwd,
		lanePath: `${main}-land-${name}`,
		// The turn stops waiting on GitHub this long before land would end it, so it can clear its
		// checks branch and say why itself.
		deadline: endsAt - CLEAN_UP_MS,
	}
	const child = spawn(process.execPath, [TURN, JSON.stringify(request)], {
		cwd,
		detached: true,
		// No input: the turn runs unattended, and nothing in it may wait on a terminal.
		stdio: ['ignore', 'inherit', 'inherit'],
	})
	const exited = new Promise<number | null>((done, failed) => {
		child.once('error', failed)
		child.once('exit', done)
	})
	const pid = child.pid
	if (pid === undefined) {
		await exited
		throw new TurnFailed("The turn didn't start")
	}
	// Named at once: until land has heard it exit, the id is the turn's, even if it has finished.
	const started = startOf(pid)
	if (started === undefined) {
		// It can't be told apart from a newcomer later, so it doesn't run unnamed: as land hasn't
		// heard it exit, its group is certainly the turn's.
		signalGroup(pid, 'SIGKILL')
		await exited
		throw new TurnFailed(
			`The turn's process ${pid} couldn't be named (ps failed), so it was ended`,
		)
	}
	const group: Named = { pid, started }
	now.group = group
	queue.running(group, endsAt)
	let timedOut = false
	const timer = setTimeout(() => {
		timedOut = true
		void endGroup(group)
	}, limitMs)
	try {
		const code = await exited
		// Whatever the turn left running ends with it.
		if (groupAlive(group) && !(await endGroup(group)))
			say(`Some of the turn's process group ${group.pid} couldn't be ended`)
		// The turn can be ended just after its move, which it then says.
		const unlessMoved = `${name} is as it was, unless the turn said it moved`
		if (timedOut)
			throw new TurnFailed(
				`The turn ran out of time (${config.timeLimitMinutes} minutes) and was ended: ${unlessMoved}.`,
			)
		if (now.stopped) {
			say(`Stopped: the turn was ended, and ${unlessMoved}.`)
			return exitCodeOf(now.stopped)
		}
		return code === 0 ? 0 : 1
	} finally {
		clearTimeout(timer)
		queue.leave()
	}
}
