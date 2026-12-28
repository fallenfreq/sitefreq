// Processes and process groups, named so a reused id can't be mistaken for them. A process is its
// id and the time it started, as `ps` gives it in one fixed form (the C locale, UTC), so every
// session reads the same name. A group is its leader's name: while the leader lives, the group is
// ours; once the leader is gone, a process with the leader's id is a newcomer (the system never
// gives a new process an id a live group still uses), so the group counts as ours only while no
// process has that id and some of the group is left.
import { execFileSync } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'

export interface Named {
	pid: number
	started: string
}

// When a process started, or undefined if there's none with that id.
export function startOf(pid: number): string | undefined {
	try {
		const started = execFileSync('ps', ['-o', 'lstart=', '-p', String(pid)], {
			encoding: 'utf8',
			env: { ...process.env, LC_ALL: 'C', TZ: 'UTC' },
		}).trim()
		return started || undefined
	} catch {
		return undefined
	}
}

export const named = (pid: number): Named => {
	const started = startOf(pid)
	if (started === undefined) throw new Error(`No process ${pid}`)
	return { pid, started }
}

export const alive = ({ pid, started }: Named): boolean => startOf(pid) === started

function anyOfGroup(group: number): boolean {
	try {
		process.kill(-group, 0)
		return true
	} catch (error) {
		// One of it is there but runs as another user.
		return error instanceof Error && 'code' in error && error.code === 'EPERM'
	}
}

// Whether the group led by `leader` is still running anything.
export function groupAlive(leader: Named): boolean {
	const now = startOf(leader.pid)
	if (now !== undefined) return now === leader.started
	return anyOfGroup(leader.pid)
}

const GRACE_MS = 5_000

// Sends a signal to every process of a group. A group gone already, or out of reach, gets nothing:
// whether that matters is for the caller to see by looking again.
export function signalGroup(group: number, signal: NodeJS.Signals): void {
	try {
		process.kill(-group, signal)
	} catch {
		// Gone, or out of reach.
	}
}

// Ends the group led by `leader`, if it's still that group: SIGTERM, then SIGKILL for what's left
// after the grace period. False if some of it couldn't be ended (a member that became another user).
export async function endGroup(leader: Named): Promise<boolean> {
	const signal = (name: NodeJS.Signals) => {
		if (groupAlive(leader)) signalGroup(leader.pid, name)
	}
	const waitGone = async () => {
		for (let waited = 0; groupAlive(leader) && waited < GRACE_MS; waited += 100)
			await sleep(100)
		return !groupAlive(leader)
	}
	signal('SIGTERM')
	if (await waitGone()) return true
	signal('SIGKILL')
	return await waitGone()
}
