// One queue per repo and target, shared by every worktree of the repo on this machine: each land
// joins with a ticket named by when it joined, and only the oldest live ticket may take the turn,
// so turns go in the order they joined. The turn is a file made by an atomic link(), which fails
// if it's there already. Processes are named by id and start time (processes.ts), so a ticket or
// turn whose land has died is taken back at once, with no time-outs to tune, and a reused id is
// never mistaken for it. While a turn runs, its file also names the turn's process group and its
// deadline: the turn is held while that group runs, and once the deadline has passed with its land
// gone, the next waiter ends the group and takes the turn. Modelled on claude-code-merge-queue's
// queue lock (github.com/funador/claude-code-merge-queue, MIT).
import {
	existsSync,
	linkSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	unlinkSync,
	writeFileSync,
} from 'node:fs'
import { basename, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { z } from 'zod'
import { alive, endGroup, groupAlive, named, type Named } from './processes.ts'

const process_ = z.object({ pid: z.number(), started: z.string() })
const ticket = process_.extend({ who: z.string(), since: z.number() })
// The turn: its land, since when it's held, and while it runs, the turn's group and deadline.
const holder = ticket.extend({ group: process_.optional(), deadline: z.number().optional() })
export type Holder = z.infer<typeof holder>

export interface WaitNews {
	ahead: number
	holder: Holder | undefined
}

const POLL_MS = 500

function remove(file: string): void {
	try {
		unlinkSync(file)
	} catch {
		// Gone already: another waiter cleared it.
	}
}

function read<T>(file: string, schema: z.ZodType<T>): T | undefined {
	try {
		return schema.parse(JSON.parse(readFileSync(file, 'utf8')))
	} catch {
		return undefined
	}
}

// A turn is held while its land, or the group it's running, is alive.
const holds = (held: Holder) => alive(held) || (held.group !== undefined && groupAlive(held.group))

export class Queue {
	readonly #tickets: string
	readonly #turn: string
	readonly #ticket: string
	readonly #drafts: string
	readonly #me: z.infer<typeof ticket>
	#holding = false

	// `folder` is this target's own, `who` says which worktree and branch, for the others to read.
	constructor(folder: string, who: string) {
		this.#tickets = join(folder, 'tickets')
		this.#turn = join(folder, 'turn')
		this.#drafts = join(folder, 'drafts')
		mkdirSync(this.#tickets, { recursive: true })
		mkdirSync(this.#drafts, { recursive: true })
		this.#me = { ...named(process.pid), who, since: Date.now() }
		// Zero-padded, so names sort by when they joined.
		this.#ticket = join(
			this.#tickets,
			`${String(this.#me.since).padStart(15, '0')}-${String(process.pid).padStart(10, '0')}`,
		)
		process.on('exit', () => this.leave())
	}

	#holder(): Holder | undefined {
		return read(this.#turn, holder)
	}

	#liveTickets(): string[] {
		const live: string[] = []
		for (const name of readdirSync(this.#tickets).sort()) {
			const file = join(this.#tickets, name)
			const of = read(file, ticket)
			if (of && alive(of)) live.push(name)
			else if (file !== this.#ticket) remove(file)
		}
		return live
	}

	// Writes a queue file through a draft, so a reader never sees half of it: linked, which fails if
	// the file is there, or renamed over it. Drafts have a folder of their own, so the tickets folder,
	// which waiters clear of what they can't read, only ever holds whole tickets.
	#write(file: string, value: object, how: 'link' | 'rename'): boolean {
		const draft = join(this.#drafts, `${basename(file)}.${process.pid}`)
		writeFileSync(draft, JSON.stringify(value))
		try {
			if (how === 'rename') renameSync(draft, file)
			else linkSync(draft, file)
			return true
		} catch (error) {
			if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error
			return false
		} finally {
			remove(draft)
		}
	}

	// Takes the turn if nobody holds it. A holder that's gone is cleared; so is one whose land is
	// gone and whose deadline has passed, once its group is ended.
	async #tryTake(): Promise<boolean> {
		if (this.#write(this.#turn, { ...this.#me, since: Date.now() }, 'link')) return true
		const held = this.#holder()
		if (!held || !holds(held)) remove(this.#turn)
		else if (
			!alive(held)
			&& held.group !== undefined
			&& held.deadline !== undefined
			&& Date.now() > held.deadline
		) {
			await endGroup(held.group)
			remove(this.#turn)
		}
		return false
	}

	// Waits for this process's turn and takes it. `news` hears each change of place, and the holder
	// again for every `remindMs` it keeps the turn.
	async take(news?: (wait: WaitNews) => void, remindMs = 10 * 60_000): Promise<void> {
		const name = this.#ticket.slice(this.#tickets.length + 1)
		let told = ''
		for (;;) {
			// A waiter's ticket is there while it waits, whoever cleared it.
			if (!existsSync(this.#ticket)) this.#write(this.#ticket, this.#me, 'rename')
			const ahead = this.#liveTickets().indexOf(name)
			if (ahead === 0 && (await this.#tryTake())) {
				this.#holding = true
				remove(this.#ticket)
				return
			}
			const held = this.#holder()
			const holding = held && holds(held) ? held : undefined
			const reminders = holding ? Math.floor((Date.now() - holding.since) / remindMs) : 0
			const now = `${ahead}:${holding?.pid ?? ''}:${reminders}`
			if (now !== told) {
				told = now
				news?.({ ahead, holder: holding })
			}
			await sleep(POLL_MS)
		}
	}

	// Records the turn's process group (by its leader) and its deadline, for the waiters.
	running(group: Named, deadline: number): void {
		const held = this.#holder()
		if (this.#holding && held?.pid === process.pid)
			this.#write(this.#turn, { ...held, group, deadline }, 'rename')
	}

	leave(): void {
		if (this.#holding && this.#holder()?.pid === process.pid) remove(this.#turn)
		this.#holding = false
		remove(this.#ticket)
	}
}
