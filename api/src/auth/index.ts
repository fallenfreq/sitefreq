import { drizzle } from 'drizzle-orm/d1'
import { z } from 'zod'
import { zitadel } from '../providers/zitadel.js'
import { zitadelSetup } from '../providers/zitadelSetup.js'
import { authCookies } from './http.js'
import { SetupProblem, type AccountProvider, type IdentityProvider } from './provider.js'
import { sessionStore, userOf, type Session, type SessionUser, type WaitUntil } from './sessions.js'
import { signInSettings } from './signInSettings.js'
import { siteSealer } from './siteSealer.js'

// Signing in, put together from its settings. The one place that names the provider
// (docs/auth.md, "The provider boundary"): another provider changes the `zitadel…` lines.

// Needed whenever a request's cookies or origin are checked, so checked at once.
const requestSettings = z.object({
	APP_ORIGINS: z
		.string()
		.transform((list) => list.split(',').map((origin) => origin.trim()))
		.refine(
			(list) => list.every(isOrigin),
			'origins such as https://example.com, comma-separated',
		),
	DEV_INSECURE_COOKIES: z.enum(['true', 'false']).optional(),
})

// Checked when first used, so a missing setting breaks signing in, not every request
// (docs/auth.md, "Settings"). The rest of the provider's are the host's or the site's own
// (signInSettings.ts), loaded when first needed.
const issuerSetting = z.object({ OIDC_ISSUER: z.url() })

/** The session a request carries, read when first asked for, once. */
export interface RequestSession {
	/** Who's signed in, as last known; null if no one. */
	user: () => Promise<SessionUser | null>
	/** The same, vouched for by the provider in the last 10 minutes (calls that need sign-in). */
	checkedUser: () => Promise<SessionUser | null>
	/** Your account at the provider, with the session's own token (account calls). */
	account: () => Promise<{ user: SessionUser; account: AccountProvider } | null>
	/** Whether it was asked for: the response then depends on the cookie. */
	readonly used: boolean
}

export function authFromEnv(env: { DB: D1Database }) {
	const { APP_ORIGINS, DEV_INSECURE_COOKIES } = requestSettings.parse(env)
	const cookies = authCookies(DEV_INSECURE_COOKIES === 'true')
	const db = drizzle(env.DB)
	const issuer = () => issuerSetting.parse(env).OIDC_ISSUER
	const settings = signInSettings(db, env, zitadelSetup(env, issuer))
	const provider = () => zitadel(issuer(), currentSettings, settings.signedIn)
	const currentSettings = once(settings.current)
	const sessions = async () => {
		const tokens = await siteSealer('session tokens', env)
		return sessionStore(db, tokens, provider().identity)
	}
	// A Sign in press signs in with the settings it set up, never ones read before.
	async function forSignIn(waitUntil: WaitUntil): Promise<IdentityProvider | SetupProblem> {
		const ready = await settings.forSignIn(APP_ORIGINS, waitUntil)
		if (ready instanceof SetupProblem) return ready
		return zitadel(issuer(), () => Promise.resolve(ready), settings.signedIn).identity
	}

	function forRequest(request: Request, waitUntil: WaitUntil): RequestSession {
		const id = cookies.session.read(request.headers.get('Cookie'))
		let used = false
		const store = once(sessions)
		const stored = once(async () => {
			used = true
			return id ? (await store()).read(id) : null
		})
		const checked = once(async () => {
			const session = await stored()
			return session && (await store()).checked(session, waitUntil)
		})
		const account = once(async () => {
			const session = await checked()
			const accessToken = session && (await (await store()).accessToken(session, waitUntil))
			if (!session || !accessToken) return null
			return {
				user: userOf(session),
				account: provider().account({ subject: session.subject, accessToken }),
			}
		})
		return {
			get used() {
				return used
			},
			user: async () => toUser(await stored()),
			checkedUser: async () => toUser(await checked()),
			account,
		}
	}

	return {
		appOrigins: APP_ORIGINS,
		cookies,
		provider: () => provider().identity,
		forSignIn,
		sessions,
		forRequest,
	}
}

// Runs `load` when first called; later calls share its answer.
function once<T>(load: () => Promise<T>) {
	let loaded: Promise<T> | undefined
	return () => (loaded ??= load())
}

const toUser = (session: Session | null) => session && userOf(session)

function isOrigin(text: string) {
	try {
		return new URL(text).origin === text
	} catch {
		return false
	}
}
