// The queue: turns in the order they joined, one at a time, and a dead holder's turn taken back.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { Queue } from '../src/queue.ts'

const HOLD = join(import.meta.dirname, 'fixtures/holdTurn.ts')
const SWEEP = join(import.meta.dirname, 'fixtures/sweep.ts')
const holdTurn = (folder: string, name: string, ms: number, env: Record<string, string> = {}) =>
	spawn(process.execPath, [HOLD, folder, name, String(ms)], { env: { ...process.env, ...env } })

test('turns go in the order they joined, one at a time', async () => {
	const folder = mkdtempSync(join(tmpdir(), 'land-queue-'))
	try {
		const events: string[] = []
		const holders = ['a', 'b', 'c'].map(async (name, at) => {
			await sleep(at * 100)
			const child = spawn(process.execPath, [HOLD, folder, name, '400'])
			child.stdout.on('data', (chunk: Buffer) =>
				events.push(...chunk.toString().trim().split('\n')),
			)
			await new Promise((done) => child.on('close', done))
		})
		await Promise.all(holders)
		assert.deepEqual(events, ['took a', 'left a', 'took b', 'left b', 'took c', 'left c'])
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
		const holder = spawn(process.execPath, [HOLD, folder, 'holder', '1500'])
		await new Promise<void>((done) => holder.stdout.once('data', () => done()))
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
		const events: string[] = []
		const hear = (child: ReturnType<typeof holdTurn>) => {
			child.stdout.on('data', (chunk: Buffer) =>
				events.push(...chunk.toString().trim().split('\n')),
			)
			return new Promise((done) => child.on('close', done))
		}
		const first = hear(
			holdTurn(folder, 'a', 1500, { LC_ALL: 'en_GB.UTF-8', TZ: 'Europe/London' }),
		)
		await sleep(300)
		const second = hear(
			holdTurn(folder, 'b', 100, { LC_ALL: 'fr_FR.UTF-8', TZ: 'America/New_York' }),
		)
		await Promise.all([first, second])
		assert.deepEqual(events, ['took a', 'left a', 'took b', 'left b'])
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
