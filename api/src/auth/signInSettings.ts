import { and, eq, isNull, lt, or } from 'drizzle-orm'
import type { Db } from '../db.js'
import { errorForLogs } from '../errorForLogs.js'
import { signInSettings as table } from '../schemas/signIn.js'
import { SetupProblem, type SignInSetup } from './provider.js'
import type { WaitUntil } from './sessions.js'
import { siteSealer } from './siteSealer.js'

// Where sign-in's settings come from (docs/auth.md, "Settings"): the host's, which win as a group,
// else the ones the site set up itself, kept sealed in its database and set up on a Sign in press.

const ROW = 1
const PLACE = 'sign-in settings'
/** How long one request may hold the right to change what's stored (setup, or the change after a
 * sign-in): a run makes at most 10 calls to the provider, each timing out at 10 s, so it can't
 * outlast this; only an isolate that dies leaves it to run out. */
const LEASE = 3 * 60 * 1000

const BUSY = new SetupProblem('Signing in is being set up. Try again in a moment.')

export function signInSettings<Settings, Stored extends Settings>(
	db: Db,
	env: unknown,
	setup: SignInSetup<Settings, Stored>,
) {
	const sealer = () => siteSealer(PLACE, env)

	// What's stored, or null: none yet, or it won't open (the site's secret changed without keeping
	// the previous one), so the next Sign in press makes it again. A missing secret throws.
	async function read(): Promise<Stored | null> {
		const row = await db.select({ settings: table.settings }).from(table).get()
		if (!row?.settings) return null
		const opener = await sealer()
		try {
			const opened: unknown = JSON.parse(await opener.open(row.settings, PLACE))
			return setup.stored.parse(opened)
		} catch {
			console.warn(
				"Sign-in's stored settings won't open: the next Sign in press sets them up again",
			)
			return null
		}
	}

	async function save(stored: Stored) {
		const sealed = await (await sealer()).seal(JSON.stringify(stored), PLACE)
		await db.update(table).set({ settings: sealed }).where(eq(table.id, ROW))
	}

	// Runs `change` as the one request holding the lease, or gives BUSY. What's stored is read again
	// once it's held: another request may have changed it since this one looked.
	async function withLease<T>(change: () => Promise<T>): Promise<T | SetupProblem> {
		await db.insert(table).values({ id: ROW }).onConflictDoNothing()
		const now = new Date()
		const lease = crypto.randomUUID()
		const [claimed] = await db
			.update(table)
			.set({ setupLease: lease, setupLeaseUntil: new Date(now.getTime() + LEASE) })
			.where(
				and(
					eq(table.id, ROW),
					or(isNull(table.setupLeaseUntil), lt(table.setupLeaseUntil, now)),
				),
			)
			.returning({ id: table.id })
		if (!claimed) return BUSY
		try {
			return await change()
		} finally {
			await db
				.update(table)
				.set({ setupLease: null, setupLeaseUntil: null })
				.where(eq(table.setupLease, lease))
		}
	}

	const setUp = (origins: readonly string[]) =>
		withLease(async () => {
			const saved = await read()
			if (saved && setup.isReady(saved, origins)) return saved
			return await setup.run(saved, origins, save)
		})

	// A change after a sign-in, to what's stored then. Busy, or the sign-in cut off: not made, and the
	// step runs again at the next sign-in.
	const update = async (change: (stored: Stored) => Stored) => {
		await withLease(async () => {
			const saved = await read()
			if (saved) await save(change(saved))
		})
	}

	return {
		/** The settings in use: the host's, else the stored ones. Throws when there are none. */
		async current(): Promise<Settings> {
			const settings = setup.fromHost() ?? (await read())
			if (!settings) throw new Error("Sign-in isn't set up yet: no one has pressed Sign in")
			return settings
		},

		/**
		 * After someone signs in, before their session is made: setup's step that needs them, with
		 * the roles it gave them. Nothing for the host's settings. A failure is logged and gives
		 * nothing: sign-in finishes, and the next sign-in tries again.
		 */
		async signedIn(userInfo: Readonly<Record<string, unknown>>): Promise<readonly string[]> {
			if (setup.fromHost()) return []
			try {
				const saved = await read()
				return saved ? await setup.signedIn(saved, userInfo, update) : []
			} catch (error) {
				console.warn("Sign-in setup's step after signing in failed:", errorForLogs(error))
				return []
			}
		},

		/**
		 * For a Sign in press: the settings to sign in with, set up first when they need to be. The
		 * setup is kept alive past the response, so a press cut off (a second click, a reload) still
		 * finishes it and frees the lease.
		 */
		async forSignIn(
			origins: readonly string[],
			waitUntil: WaitUntil,
		): Promise<Settings | SetupProblem> {
			const host = setup.fromHost()
			if (host) return host
			const saved = await read()
			if (saved && setup.isReady(saved, origins)) return saved
			const settingUp = setUp(origins)
			waitUntil(settingUp)
			return settingUp
		},
	}
}
