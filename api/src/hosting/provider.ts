import type { z } from 'zod'

// The hosting's provider as the rest of the app sees it (docs/hosting.md, "The site's key to its
// host"): what it takes to connect the running site to its host, and the connection features use.
// Only its file knows which host it is; another host is another file meeting this, chosen in
// hosting/index.ts.

/** The host refused the key, as it was pasted or while the site uses it: said to the admin in these
 * words. Any other failure is a fault. */
export class KeyRefused extends Error {
	override name = 'KeyRefused'
}

/** The host's settings for the key, taken as a group (docs/hosting.md, "Settings"). */
export type FromHost<Connection> =
	| { connection: Connection }
	/** It names some of them: these are missing. */
	| { missing: readonly string[] }
	/** It names none. */
	| null

export interface HostingProvider<Site, Stored, Connection> {
	/** The page's words for the host and its key. */
	words: {
		/** The host, such as Cloudflare. */
		host: string
		/** What the key is used for, finishing "The site uses it for …". */
		uses: string
		/** The host's setting that sets the key by hand. */
		keySetting: string
	}
	/** What's known of the site itself (the deploy gives it, or the site names it), or null: not
	 * connected. */
	site: (env: unknown) => Site | null
	/** The host's settings for the key. */
	fromHost: (env: unknown, site: Site) => FromHost<Connection>
	/** What's kept sealed for a pasted key. */
	stored: z.ZodType<Stored>
	connectionOf: (site: Site, stored: Stored) => Connection
	/** Save's call: what to keep for the key. Throws KeyRefused when the host refuses it. */
	connect: (key: string) => Promise<Stored>
	/** The host's page for making the key, filled in. */
	keyPage: (site: Site) => string
	/** The end of the key the Hosting page shows, as the host's own list of keys shows it: never
	 * more than is safe to show. */
	keyEnd: (connection: Connection) => string
}
