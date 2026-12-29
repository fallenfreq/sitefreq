// The queue: turns in the order they joined, one at a time, and a dead holder's turn taken back.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { named } from '../src/processes.ts'
import { Queue } from '../src/queue.ts'

const HOLD = join(import.meta.dirname, 'fixtures/holdTurn.ts')
const SWEEP = join(import.meta.dirname, 'fixtures/sweep.ts')
const holdTurn = (folder: string, name: string, ms: number, env: Record<string, string> = {}) =>
	spawn(process.execPath, [HOLD, folder, name, String(ms)], { env: { ...process.env, ...env } })

// Notes what a holder says of its turn, once it has joined: the next starts only then, as how long a
// process takes to start depends on the machine.
async function joined(holder: ReturnType<typeof holdTurn>, turns: string[] = []) {
	const closed = new Promise((done) => holder.on('close', done))
	const hasJoined = new Promise<void>((done) =>
		createInterface(holder.stdout).on('line', (line) =>
			line.startsWith('joined') ? done() : turns.push(line),
		),
	)
	await Promise.race([
		hasJoined,
		closed.then(() => assert.fail('it ended before it joined')),
	])
	return { closed }
}

test('turns go in the order they joined, one at a time', async () => {
	const folder = mkdtempSync(join(tmpdir(), 'land-queue-'))
	try {
		const turns: string[] = []
		const holders = []
		for (const name of ['a', 'b', 'c'])
			holders.push(await joined(holdTurn(folder, name, 400), turns))
		await Promise.all(holders.map(({ closed }) => closed))
		assert.deepEqual(turns, ['took a', 'left a', 'took b', 'left b', 'took c', 'left c'])
	} finally {
		rmSync(folder, { recursive: true, force: true })
	}
})

test('a free turn waits for whoever joined first', async () => {
	const folder = mkdtempSync(join(tmpdir(), 'land-queue-'))
	try {
		// An older ticket, of a process that's alive (this one's), which doesn't take the turn.
		const tickets = join(folder, 'tickets')
		const older = join(tickets, `${'0'.repeat(15)}-${String(process.pid).padStart(10, '0')}`)
		mkdirSync(tickets)
		writeFileSync(older, JSON.stringify({ ...named(process.pid), who: 'older', since: 0 }))
		const queue = new Queue(folder, 'me')
		let isTaken = false
		const taken = queue.take().then(() => (isTaken = true))
		await sleep(1200)
		assert.equal(isTaken, false, 'it went before the older one')
		rmSync(older)
		await taken
		queue.leave()
	} finally {
		rmSync(folder, { recursive: true, force: true })
	}
})

test('a turn whose process has died is taken back at once', async () => {
	const folder = mkdtempSync(join(tmpdir(), 'land-queue-'))
	try {
		const { pid } = spawnSync(process.execPath, ['-e', ''])
		assert.ok(pid)
		mkdirSync(join(folder, 'tickets'), { recursive: true })
		writeFileSync(
			join(folder, 'turn'),
			JSON.stringify({
				pid,
				started: 'Mon Dec 28 22:00:00 2026',
				who: 'gone',
				since: Date.now(),
			}),
		)
		writeFileSync(
			join(folder, 'tickets', `${'0'.repeat(15)}-${String(pid).padStart(10, '0')}`),
			'{}',
		)
		const queue = new Queue(folder, 'me')
		await Promise.race([
			queue.take(),
			sleep(3000).then(() => assert.fail('the dead holder kept the turn')),
		])
		queue.leave()
	} finally {
		rmSync(folder, { recursive: true, force: true })
	}
})

test('a waiter whose ticket vanished still gets its turn', async () => {
	const folder = mkdtempSync(join(tmpdir(), 'land-queue-'))
	try {
		await joined(holdTurn(folder, 'holder', 1500))
		const waiter = new Queue(folder, 'me')
		const taken = waiter.take()
		await sleep(600)
		for (const name of readdirSync(join(folder, 'tickets')))
			rmSync(join(folder, 'tickets', name))
		await Promise.race([
			taken,
			sleep(5000).then(() => assert.fail('the waiter never got its turn')),
		])
		waiter.leave()
	} finally {
		rmSync(folder, { recursive: true, force: true })
	}
})

test('lands in other languages and time zones agree on who is alive', async () => {
	const folder = mkdtempSync(join(tmpdir(), 'land-queue-'))
	try {
		const turns: string[] = []
		const first = await joined(
			holdTurn(folder, 'a', 1500, { LC_ALL: 'en_GB.UTF-8', TZ: 'Europe/London' }),
			turns,
		)
		const second = await joined(
			holdTurn(folder, 'b', 100, { LC_ALL: 'fr_FR.UTF-8', TZ: 'America/New_York' }),
			turns,
		)
		await Promise.all([first.closed, second.closed])
		assert.deepEqual(turns, ['took a', 'left a', 'took b', 'left b'])
	} finally {
		rmSync(folder, { recursive: true, force: true })
	}
})

test('joining never trips on another waiter clearing what it can’t read', async () => {
	const folder = mkdtempSync(join(tmpdir(), 'land-queue-'))
	try {
		mkdirSync(join(folder, 'tickets'))
		const sweeper = spawn(process.execPath, [SWEEP, folder, '60000'])
		const swept = new Promise((done) => sweeper.on('close', done))
		await sleep(300)
		for (let i = 0; i < 300; i++) {
			const queue = new Queue(folder, 'me')
			await queue.take()
			queue.leave()
		}
		sweeper.kill()
		await swept
	} finally {
		rmSync(folder, { recursive: true, force: true })
	}
})
