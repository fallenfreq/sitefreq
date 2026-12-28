// The land command, run as a session runs it, against throwaway repos (repos.ts).
import assert from 'node:assert/strict'
import {
	existsSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { git, land, landProcess, repos, type Repos } from './repos.ts'

// The step the tests' targets take: writes its words, one a line, and commits them.
const STEP_SCRIPT = `printf '%s\\n' "$@" > words.txt && git add words.txt && git commit --quiet -m "chore: step $*"\n`
const config = (more: object = {}) => ({
	checks: 'checks.yml',
	targets: {
		main: { move: 'fast-forward', step: 'sh step.sh' },
		rc: { move: 'replace', from: 'main', step: 'sh step.sh' },
	},
	...more,
})

let made: Repos | undefined
afterEach(() => made?.done())
const setUp = (more: object = {}, files: Record<string, string> = {}) => {
	made = repos(config(more), { 'step.sh': STEP_SCRIPT, ...files })
	return made
}
// A folder of the test's own for a step to write in, outside the repos.
const outsides: string[] = []
afterEach(() => {
	for (const folder of outsides.splice(0)) rmSync(folder, { recursive: true, force: true })
})
const outside = () => {
	const folder = mkdtempSync(join(tmpdir(), 'land-out-'))
	outsides.push(folder)
	return folder
}
const show = (cwd: string, ref: string, file: string) => git(cwd, 'show', `${ref}:${file}`)

test('a plain landing fast-forwards main to the session’s commit', async () => {
	const { clone, commit, originHas } = setUp()
	const session = clone('session')
	const mine = commit(session, 'a.txt', 'a')
	const { code, out } = await land(session, [])
	assert.equal(code, 0, out)
	assert.equal(originHas('main'), mine)
	assert.match(out, /main is now \w+ change a\.txt/)
	assert.equal(
		git(made?.origin ?? '', 'branch', '--list', 'land/*'),
		'',
		'the checks branch is deleted',
	)
})

test('the session’s worktree, branch and uncommitted files are never changed', async () => {
	const { clone, commit, originHas } = setUp()
	const other = clone('other')
	commit(other, 'b.txt', 'b')
	git(other, 'push', '--quiet', 'origin', 'HEAD:main')
	const session = clone('session')
	git(session, 'reset', '--quiet', '--hard', 'HEAD~1')
	const mine = commit(session, 'a.txt', 'a')
	writeFileSync(join(session, 'a.txt'), 'still editing')
	const { code, out } = await land(session, [])
	assert.equal(code, 0, out)
	assert.equal(git(session, 'rev-parse', 'HEAD'), mine)
	assert.equal(readFileSync(join(session, 'a.txt'), 'utf8'), 'still editing')
	const landed = originHas('main')
	assert.ok(landed)
	assert.equal(
		git(session, 'rev-parse', `${landed}~1`),
		git(other, 'rev-parse', 'HEAD'),
		'rebased onto main',
	)
})

test('turns go one at a time: the second is rebased onto the first’s landing', async () => {
	const { clone, commit, originHas } = setUp()
	const first = clone('first')
	const second = join(first, '..', 'second')
	git(first, 'worktree', 'add', '--quiet', '-b', 'second', second)
	commit(first, 'a.txt', 'a', 'first change')
	commit(second, 'b.txt', 'b', 'second change')
	let started: (() => void) | undefined
	const turnTaken = new Promise<void>((resolve) => (started = resolve))
	const one = land(first, [], 'slow', (line) => {
		if (/Your turn/.test(line)) started?.()
	})
	await Promise.race([turnTaken, one])
	const two = await land(second, [], 'slow')
	const oneDone = await one
	assert.equal(oneDone.code, 0, oneDone.out)
	assert.equal(two.code, 0, two.out)
	assert.match(two.out, /Next; the turn is held by/)
	const log = git(first, 'log', '--format=%s', originHas('main') ?? '')
	assert.deepEqual(log.split('\n').slice(0, 2), ['second change', 'first change'])
})

test('a conflict ends the turn: main, the branch and the next turn are unaffected', async () => {
	const { clone, commit, originHas } = setUp()
	const other = clone('other')
	commit(other, 'a.txt', 'theirs')
	git(other, 'push', '--quiet', 'origin', 'HEAD:main')
	const before = originHas('main')
	const session = clone('session')
	git(session, 'reset', '--quiet', '--hard', 'HEAD~1')
	const mine = commit(session, 'a.txt', 'mine')
	const { code, out } = await land(session, [])
	assert.equal(code, 1)
	assert.match(out, /doesn't rebase onto origin\/main.*\n.*a\.txt/)
	assert.equal(originHas('main'), before)
	assert.equal(git(session, 'rev-parse', 'HEAD'), mine)
	const next = clone('next')
	commit(next, 'c.txt', 'c')
	assert.equal((await land(next, [])).code, 0)
})

test('the step gets the words after -- as given, and its commit lands on top', async () => {
	const { clone, commit, origin, originHas } = setUp()
	const session = clone('session')
	commit(session, 'a.txt', 'a')
	const { code, out } = await land(session, ['--', 'minor', '--rc', 'two words'])
	assert.equal(code, 0, out)
	assert.equal(show(origin, 'main', 'words.txt'), 'minor\n--rc\ntwo words')
	assert.equal(
		git(origin, 'log', '-1', '--format=%s', 'main'),
		'chore: step minor --rc two words',
	)
	assert.ok(originHas('main'))
})

test('failed checks leave main as it was, and the step’s commit is dropped', async () => {
	const { clone, commit, originHas } = setUp()
	const before = originHas('main')
	const session = clone('session')
	const mine = commit(session, 'a.txt', 'a')
	const { code, out } = await land(session, ['--', 'minor'], 'fail')
	assert.equal(code, 1)
	assert.match(out, /The checks failed \(failure\): https:\/\/runs\.test\//)
	assert.equal(originHas('main'), before)
	assert.equal(git(session, 'rev-parse', 'HEAD'), mine)
	// Landing again makes the step afresh, from the session's own commit.
	const again = await land(session, ['--', 'patch'])
	assert.equal(again.code, 0, again.out)
	assert.equal(git(session, 'show', 'origin/main:words.txt'), 'patch')
})

test('a replace target is rebuilt from its `from` with the step', async () => {
	const { clone, commit, origin, originHas } = setUp()
	const session = clone('session')
	commit(session, 'a.txt', 'a')
	git(session, 'push', '--quiet', 'origin', 'HEAD:rc')
	const { code, out } = await land(session, ['rc', '--', '1.0.0-rc.1'])
	assert.equal(code, 0, out)
	assert.equal(
		git(origin, 'rev-parse', 'rc~1'),
		originHas('main'),
		'built on main, not the session’s commit',
	)
	assert.equal(show(origin, 'rc', 'words.txt'), '1.0.0-rc.1')
	assert.match(out, /rc is now \w+ chore: step 1\.0\.0-rc\.1/)
})

test('a replace target that moved during the turn is left alone', async () => {
	// beforeMove stands in for another push to rc while the turn's checks ran.
	const { clone, originHas } = setUp({
		targets: {
			rc: {
				move: 'replace',
				from: 'main',
				step: 'sh step.sh',
				beforeMove: 'git push --quiet --force origin HEAD~1:refs/heads/rc',
			},
		},
	})
	const session = clone('session')
	const { code, out } = await land(session, ['rc', '--', 'x'])
	assert.equal(code, 1)
	assert.match(out, /rc wasn't moved/)
	assert.equal(originHas('rc'), originHas('main'))
})

test('a turn past its time limit ends as a failure and frees the queue', async () => {
	const { clone, commit, originHas } = setUp({ timeLimitMinutes: 0.03 })
	const before = originHas('main')
	const session = clone('session')
	commit(session, 'a.txt', 'a')
	const { code, out } = await land(session, [], 'hang')
	assert.equal(code, 1)
	assert.match(out, /ran out of time/)
	assert.equal(originHas('main'), before)
	assert.equal((await land(session, [], 'pass')).code, 0)
})

test('refusals: nothing to land, an unknown target, words for no step, settings it can’t read', async () => {
	const { clone, commit } = setUp()
	const session = clone('session')
	assert.match((await land(session, [])).out, /Nothing to land/)
	assert.match((await land(session, ['rc'])).out, /Nothing to land: rc takes a step's words/)
	assert.match((await land(session, ['staging'])).out, /No target staging/)
	commit(
		session,
		'land.config.json',
		JSON.stringify({ checks: 'c.yml', targets: { main: { move: 'fast-forward' } } }),
	)
	assert.match((await land(session, ['--', 'minor'])).out, /main has no step to give minor to/)
	commit(session, 'land.config.json', JSON.stringify({ checks: 'c.yml', targets: {}, extra: 1 }))
	const bad = await land(session, [])
	assert.equal(bad.code, 1)
	assert.match(bad.out, /Unrecognized key.*extra/)
})

test('nothing a timed-out turn started keeps running, and its checks branch is deleted', async () => {
	const folder = outside()
	const { clone, commit, origin } = setUp({
		timeLimitMinutes: 0.03,
		targets: {
			main: {
				move: 'fast-forward',
				step: `sh -c 'echo > ${folder}/started.txt; (sleep 3; echo > ${folder}/late.txt) & sleep 60' --`,
			},
		},
	})
	const session = clone('session')
	commit(session, 'a.txt', 'a')
	const { code, out } = await land(session, ['--', 'x'])
	assert.equal(code, 1)
	assert.match(out, /ran out of time/)
	assert.ok(existsSync(join(folder, 'started.txt')), 'the step ran')
	await sleep(4000)
	assert.equal(
		existsSync(join(folder, 'late.txt')),
		false,
		'the step’s child was ended with the turn',
	)
	const hung = await land(session, [], 'hang')
	assert.equal(hung.code, 1)
	assert.notEqual(
		git(origin, 'branch', '--list', 'land/*'),
		'',
		'a turn ended mid-checks leaves its branch',
	)
	const next = await land(session, [])
	assert.equal(next.code, 0, next.out)
	assert.equal(git(origin, 'branch', '--list', 'land/*'), '', 'the next turn clears it')
})

test('a turn whose land process is killed outright is held until what it started has finished', async () => {
	const folder = outside()
	const { clone, commit } = setUp({
		targets: {
			main: {
				move: 'fast-forward',
				step: `sh -c 'echo > ${folder}/started.txt; sleep 2; echo > ${folder}/done.txt' --`,
			},
		},
	})
	const first = clone('first')
	const second = join(first, '..', 'second')
	git(first, 'worktree', 'add', '--quiet', '-b', 'second', second)
	commit(first, 'a.txt', 'a')
	commit(second, 'b.txt', 'b')
	const killed = landProcess(first, ['--', 'x'])
	while (!existsSync(join(folder, 'started.txt'))) await sleep(50)
	killed.kill('SIGKILL')
	let doneWhenTaken: boolean | undefined
	const next = await land(second, [], 'pass', (line) => {
		if (/Your turn/.test(line)) doneWhenTaken = existsSync(join(folder, 'done.txt'))
	})
	assert.equal(next.code, 0, next.out)
	assert.equal(doneWhenTaken, true, 'the next turn waited for the step')
})

test('an older failed checks run on the same commit doesn’t count', async () => {
	const { clone, commit, originHas } = setUp()
	const session = clone('session')
	const mine = commit(session, 'a.txt', 'a')
	const { code, out } = await land(session, [], 'stale')
	assert.equal(code, 0, out)
	assert.equal(originHas('main'), mine)
})

test('the lane’s worktree is outside every checkout, so it sees no other node_modules', async () => {
	const made = setUp()
	const { clone, commit } = made
	const folder = realpathSync(made.folder)
	const session = realpathSync(clone('session'))
	commit(session, 'a.txt', 'a')
	assert.equal((await land(session, [])).code, 0)
	const worktrees = git(session, 'worktree', 'list', '--porcelain')
		.split('\n')
		.filter((line) => line.startsWith('worktree '))
		.map((line) => line.slice('worktree '.length))
	const lane = worktrees.find((path) => path !== session)
	assert.ok(lane)
	assert.equal(lane.startsWith(`${session}/`), false, lane)
	assert.ok(lane.startsWith(folder))
})

// A repo whose main step writes `started.txt`, waits `seconds`, then writes `done.txt`, in a
// folder of the test's own; and two worktrees of one clone, each with a commit to land.
function slowStep(seconds: number, more: object = {}) {
	const folder = outside()
	const { clone, commit, origin } = setUp({
		targets: {
			main: {
				move: 'fast-forward',
				step: `sh -c 'echo > ${folder}/started.txt; sleep ${seconds}; echo > ${folder}/done.txt' --`,
			},
		},
		...more,
	})
	const first = clone('first')
	const second = join(first, '..', 'second')
	git(first, 'worktree', 'add', '--quiet', '-b', 'second', second)
	commit(first, 'a.txt', 'a')
	commit(second, 'b.txt', 'b')
	const started = async () => {
		while (!existsSync(join(folder, 'started.txt'))) await sleep(50)
	}
	return { folder, first, second, origin, started }
}

const exitOf = (child: ReturnType<typeof landProcess>) =>
	new Promise<number | null>((done) => child.once('exit', (code) => done(code)))

test('stopping land during its turn ends everything the turn started, and frees the turn', async () => {
	const { folder, first, second, origin, started } = slowStep(3)
	const before = git(origin, 'rev-parse', 'main')
	const stopped = landProcess(first, ['--', 'x'])
	await started()
	stopped.kill('SIGTERM')
	assert.equal(await exitOf(stopped), 143)
	const next = await land(second, [])
	assert.equal(next.code, 0, next.out)
	await sleep(3500)
	assert.equal(existsSync(join(folder, 'done.txt')), false, 'the step was ended')
	assert.equal(git(origin, 'rev-parse', 'main~1'), before, 'only the second landing moved main')
})

test('Ctrl-C while waiting leaves the queue', async () => {
	const { first, second, started } = slowStep(2)
	const holding = landProcess(first, ['--', 'x'])
	await started()
	let waiting: (() => void) | undefined
	const isWaiting = new Promise<void>((resolve) => (waiting = resolve))
	const waiter = landProcess(second, [], (line) => {
		if (/held by/.test(line)) waiting?.()
	})
	await isWaiting
	const tickets = join(first, '.git/land/main/tickets')
	assert.equal(readdirSync(tickets).length, 1)
	waiter.kill('SIGINT')
	assert.equal(await exitOf(waiter), 130)
	assert.deepEqual(readdirSync(tickets), [])
	assert.equal(await exitOf(holding), 0)
})

test('a turn whose land was killed outright is ended by the next waiter once its time is up', async () => {
	const folder = outside()
	const { clone, commit } = setUp({
		timeLimitMinutes: 0.05,
		targets: {
			main: {
				move: 'fast-forward',
				step: `sh -c 'echo $$ > ${folder}/step.pid; exec sleep 30' --`,
			},
		},
	})
	const first = clone('first')
	const second = join(first, '..', 'second')
	git(first, 'worktree', 'add', '--quiet', '-b', 'second', second)
	commit(first, 'a.txt', 'a')
	commit(second, 'b.txt', 'b')
	const killed = landProcess(first, ['--', 'x'])
	const pidFile = join(folder, 'step.pid')
	while (!existsSync(pidFile) || !readFileSync(pidFile, 'utf8').trim()) await sleep(50)
	const step = Number(readFileSync(pidFile, 'utf8'))
	killed.kill('SIGKILL')
	await sleep(500)
	assert.ok(running(step), 'the step outlives its killed land, until its time is up')
	const next = await land(second, [])
	assert.equal(next.code, 0, next.out)
	assert.equal(running(step), false, 'the abandoned step was ended')
})

function running(pid: number): boolean {
	try {
		process.kill(pid, 0)
		return true
	} catch {
		return false
	}
}

test('when GitHub refuses a question, the turn says what GitHub said and ends', async () => {
	const { clone, commit } = setUp({ timeLimitMinutes: 0.25 })
	const session = clone('session')
	commit(session, 'a.txt', 'a')
	const { code, out } = await land(session, [], 'refuse')
	assert.equal(code, 1)
	assert.match(out, /HTTP 404: workflow checks\.yml not found/)
	assert.match(out, /No checks\.yml run appeared .* Last: HTTP 404/)
	assert.doesNotMatch(out, /ran out of time/, 'the turn ended it, by its own deadline')
})
