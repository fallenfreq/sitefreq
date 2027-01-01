import { siteSealer } from '../auth/siteSealer.js'
import type { Db } from '../db.js'
import { hostingKey as table } from '../schemas/hosting.js'
import type { HostingProvider } from './provider.js'

// The site's connection to its host (docs/hosting.md, "The site's key to its host"), read in this one
// place for every feature that uses it: the host's settings, which win as a group, else the key an
// admin pasted, kept sealed in the database.

const ROW = 1
const PLACE = 'hosting key'

/** How the site is connected to its host, in the order it's decided. */
export type HostingState<Site, Connection> =
	/** Nothing known of the site itself, such as its Worker's name. */
	| { state: 'not-connected' }
	/** The host's settings name the key, but not all of it. */
	| { state: 'host-missing'; missing: readonly string[] }
	| { state: 'host'; connection: Connection }
	/** A key an admin pasted, which they can replace. */
	| { state: 'saved'; site: Site; connection: Connection }
	| { state: 'none'; site: Site }

export function hostingConnection<Site, Stored, Connection>(
	db: Db,
	env: unknown,
	provider: HostingProvider<Site, Stored, Connection>,
) {
	const sealer = () => siteSealer(PLACE, env)

	// What's saved, or null: none yet, or it won't open (the site's secret changed without keeping
	// the previous one, or a staging copy with a secret of its own), so the admin pastes it again.
	async function saved(): Promise<Stored | null> {
		const row = await db.select({ sealed: table.sealed }).from(table).get()
		if (!row) return null
		const opener = await sealer()
		try {
			return provider.stored.parse(JSON.parse(await opener.open(row.sealed, PLACE)))
		} catch {
			console.warn("The site's saved hosting key won't open: an admin pastes it again")
			return null
		}
	}

	return {
		async current(): Promise<HostingState<Site, Connection>> {
			const site = provider.site(env)
			if (!site) return { state: 'not-connected' }
			const host = provider.fromHost(env, site)
			if (host)
				return 'connection' in host
					? { state: 'host', ...host }
					: { state: 'host-missing', ...host }
			const stored = await saved()
			return stored
				? { state: 'saved', site, connection: provider.connectionOf(site, stored) }
				: { state: 'none', site }
		},

		/** Keeps a pasted key, once the host has taken it. Throws KeyRefused when it doesn't. */
		async save(key: string): Promise<void> {
			const sealed = await (
				await sealer()
			).seal(JSON.stringify(await provider.connect(key)), PLACE)
			await db
				.insert(table)
				.values({ id: ROW, sealed })
				.onConflictDoUpdate({ target: table.id, set: { sealed } })
		},
	}
}
