import { z } from 'zod'
import { SetupProblem, type SignInSetup } from '../auth/provider.js'
import { messageOf, TIMEOUT_MS, type ZitadelClient } from './zitadel.js'

// Sign-in set up through Zitadel by the site itself (docs/auth.md, "Zitadel (the current
// provider)"), with the key of a service user that is Project Owner on the one project the site's
// owner made for it. Zitadel's management API (v1); T-163's trial made most of these calls with that
// right, and the rest are tried before release (T-350).

/** The app setup makes and finds again by its name when nothing is stored. */
const APP_NAME = 'Sitefreq'
const ADMIN_ROLE = 'admin'

// The host's group (docs/hosting.md, "Settings"): set by hand, as Somefreq's are.
const hostSettings = z.object({
	OIDC_CLIENT_ID: z.string().min(1),
	OIDC_CLIENT_SECRET: z.string().min(1),
	ZITADEL_PROJECT_ID: z.string().min(1),
})
const hostNames = hostSettings.keyof().options

const setupSettings = z.object({
	ZITADEL_SERVICE_TOKEN: z.string().min(1).optional(),
	ADMIN_EMAIL: z.string().min(1).optional(),
})

const stored = z.object({
	projectId: z.string(),
	appId: z.string(),
	clientId: z.string(),
	clientSecret: z.string(),
	/** The site's addresses the app was last given. */
	origins: z.array(z.string()),
	/** Whether `admin` was given to the owner's account: setup is finished. */
	adminGiven: z.boolean(),
})
type Stored = z.infer<typeof stored>

const KEY_REFUSED =
	"Signing in isn't set up yet: Zitadel refused the site's key (ZITADEL_SERVICE_TOKEN). It may have been deleted or have ended, or its service user may not be Project Owner on the site's project. Make a new key for the service user in Zitadel, put it in the site's settings, then press Sign in again."
const NO_ACCOUNT =
	"Signing in isn't set up yet: no account in the site's Zitadel organisation has the admin email (ADMIN_EMAIL), verified. Make that account in Zitadel, or verify its email there, or correct ADMIN_EMAIL in the site's settings. Then press Sign in again."
const MANY_ACCOUNTS =
	"Signing in isn't set up yet: more than one account in the site's Zitadel organisation has the admin email (ADMIN_EMAIL), verified. Keep it on one account, then press Sign in again."
const NO_PROJECT =
	"Signing in isn't set up yet: the site's service user isn't Project Owner on any project. In Zitadel, give it Project Owner on the project you made for the site, then press Sign in again."
const MANY_PROJECTS =
	"Signing in isn't set up yet: the site's service user is Project Owner on more than one project. In Zitadel, leave it only on the project you made for the site, then press Sign in again."

// What's read of Zitadel's answers. A list it has nothing in comes without its `result`.
const listOf = <T extends z.ZodType>(item: T) => z.object({ result: z.array(item).default([]) })
const user = z.object({
	id: z.string(),
	human: z
		.object({ email: z.object({ isEmailVerified: z.boolean().default(false) }).optional() })
		.optional(),
})
const withId = z.object({ id: z.string() })
const role = z.object({ key: z.string() })
const app = z.object({
	id: z.string(),
	name: z.string(),
	oidcConfig: z
		.object({
			clientId: z.string(),
			redirectUris: z.array(z.string()).default([]),
			postLogoutRedirectUris: z.array(z.string()).default([]),
		})
		.optional(),
})
const madeApp = z.object({ appId: z.string(), clientId: z.string(), clientSecret: z.string() })
const newSecret = z.object({ clientSecret: z.string() })
const grant = z.object({ roleKeys: z.array(z.string()).default([]) })
const answered = z.object({})

/** Zitadel refused the key: it's ended, deleted, or lacks the right. */
class KeyRefused extends Error {}

/** `issuer` reads Zitadel's address, a setting sign-in reads for both ways (auth/index.ts). */
export function zitadelSetup(
	env: unknown,
	issuer: () => string,
): SignInSetup<ZitadelClient, Stored> {
	return {
		fromHost() {
			const settings = z.record(z.string(), z.unknown()).parse(env)
			if (!hostNames.some((name) => settings[name] !== undefined)) return null
			const host = hostSettings.parse(env)
			return {
				clientId: host.OIDC_CLIENT_ID,
				clientSecret: host.OIDC_CLIENT_SECRET,
				projectId: host.ZITADEL_PROJECT_ID,
			}
		},

		stored,

		isReady: (saved, origins) => saved.adminGiven && sameSet(saved.origins, origins),

		// Steps in order, each reading first (docs/auth.md, "Zitadel (the current provider)"). What's
		// stored is used as it is: the owner is looked for only until `admin` is given, the project
		// only when none is stored.
		async run(saved, origins, save) {
			const settings = setupSettings.parse(env)
			const token = settings.ZITADEL_SERVICE_TOKEN
			const email = settings.ADMIN_EMAIL
			const missing = [
				...(token ? [] : ['ZITADEL_SERVICE_TOKEN']),
				...(email || saved?.adminGiven ? [] : ['ADMIN_EMAIL']),
			]
			if (!token || missing.length)
				return new SetupProblem(
					`Signing in isn't set up yet: the site's settings need ${missing.join(' and ')}.`,
				)
			const call = management(issuer(), token)
			try {
				const owner = saved?.adminGiven || !email ? null : await findOwner(call, email)
				if (owner instanceof SetupProblem) return owner
				const projectId = saved?.projectId ?? (await findProject(call))
				if (projectId instanceof SetupProblem) return projectId
				await addAdminRole(call, projectId)
				const current = await appFor(call, { projectId, saved, origins, save })
				if (owner === null) return current
				await giveAdmin(call, owner, projectId)
				const finished = { ...current, adminGiven: true }
				await save(finished)
				return finished
			} catch (error) {
				if (error instanceof KeyRefused) return new SetupProblem(KEY_REFUSED)
				throw error
			}
		},
	}
}

type Call = ReturnType<typeof management>

function management(issuer: string, token: string) {
	return async <T extends z.ZodType>(
		method: 'POST' | 'PUT',
		path: string,
		body: object,
		answer: T,
	): Promise<z.output<T>> => {
		const response = await fetch(new URL(`/management/v1/${path}`, issuer), {
			method,
			headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(TIMEOUT_MS),
		})
		if (response.status === 401 || response.status === 403)
			throw new KeyRefused(`Zitadel refused the key: ${await messageOf(response)}`)
		if (!response.ok)
			throw new Error(
				`Zitadel's management API answered ${response.status} to ${method} ${path}: ${await messageOf(response)}`,
			)
		return answer.parse(await response.json())
	}
}

// The one account with the owner's email, verified: anyone can register an account with someone
// else's address on Zitadel's sign-in page, but can't verify it (T-350).
async function findOwner(call: Call, email: string) {
	const { result } = await call(
		'POST',
		'users/_search',
		{
			queries: [
				{
					emailQuery: {
						emailAddress: email,
						method: 'TEXT_QUERY_METHOD_EQUALS_IGNORE_CASE',
					},
				},
			],
		},
		listOf(user),
	)
	const [owner, ...others] = result.filter((each) => each.human?.email?.isEmailVerified)
	if (!owner) return new SetupProblem(NO_ACCOUNT)
	if (others.length) return new SetupProblem(MANY_ACCOUNTS)
	return owner.id
}

// Zitadel lists only the projects the key's rights name.
async function findProject(call: Call) {
	const { result } = await call('POST', 'projects/_search', {}, listOf(withId))
	const [project, ...others] = result
	if (!project) return new SetupProblem(NO_PROJECT)
	if (others.length) return new SetupProblem(MANY_PROJECTS)
	return project.id
}

async function addAdminRole(call: Call, projectId: string) {
	const { result } = await call('POST', `projects/${projectId}/roles/_search`, {}, listOf(role))
	if (result.some(({ key }) => key === ADMIN_ROLE)) return
	await call(
		'POST',
		`projects/${projectId}/roles`,
		{ roleKey: ADMIN_ROLE, displayName: 'Admin' },
		answered,
	)
}

// The app, its secret kept as soon as Zitadel gives it (only when it makes the app or renews its
// secret), and its addresses as the site's are now.
async function appFor(
	call: Call,
	{
		projectId,
		saved,
		origins,
		save,
	}: {
		projectId: string
		saved: Stored | null
		origins: readonly string[]
		save: (stored: Stored) => Promise<void>
	},
): Promise<Stored> {
	const { result } = await call('POST', `projects/${projectId}/apps/_search`, {}, listOf(app))
	const found =
		result.find((each) => each.id === saved?.appId)
		?? result.find((each) => each.name === APP_NAME)
	const config = found?.oidcConfig
	const wanted = addressesFor(origins)
	const adminGiven = saved?.adminGiven ?? false
	if (!found || !config) {
		const made = await call(
			'POST',
			`projects/${projectId}/apps/oidc`,
			{ name: APP_NAME, ...appConfig(wanted) },
			madeApp,
		)
		const current = { projectId, ...made, origins: [...origins], adminGiven }
		await save(current)
		return current
	}
	let current: Stored
	if (saved?.appId === found.id) current = saved
	else {
		const { clientSecret } = await call(
			'POST',
			`projects/${projectId}/apps/${found.id}/oidc_config/_generate_client_secret`,
			{},
			newSecret,
		)
		current = {
			projectId,
			appId: found.id,
			clientId: config.clientId,
			clientSecret,
			origins: saved?.origins ?? [],
			adminGiven,
		}
		await save(current)
	}
	// Compared with the app as Zitadel has it: it refuses an update that changes nothing.
	if (
		!sameSet(config.redirectUris, wanted.redirectUris)
		|| !sameSet(config.postLogoutRedirectUris, wanted.postLogoutRedirectUris)
	)
		await call(
			'PUT',
			`projects/${projectId}/apps/${found.id}/oidc_config`,
			appConfig(wanted),
			answered,
		)
	if (sameSet(current.origins, origins)) return current
	current = { ...current, origins: [...origins] }
	await save(current)
	return current
}

// Read first: a run cut off after giving it carries on. Zitadel refuses a second grant on the
// project, so an account given another role there by hand first is an accepted limit (docs/auth.md).
async function giveAdmin(call: Call, userId: string, projectId: string) {
	const { result } = await call(
		'POST',
		'users/grants/_search',
		{ queries: [{ userIdQuery: { userId } }, { projectIdQuery: { projectId } }] },
		listOf(grant),
	)
	if (result.some(({ roleKeys }) => roleKeys.includes(ADMIN_ROLE))) return
	await call('POST', `users/${userId}/grants`, { projectId, roleKeys: [ADMIN_ROLE] }, answered)
}

// Where sign-in comes back to, and sign-out (api/src/server/signIn.ts), at each of the site's
// addresses.
const addressesFor = (origins: readonly string[]) => ({
	redirectUris: origins.map((origin) => `${origin}/auth/callback`),
	postLogoutRedirectUris: origins.map((origin) => `${origin}/`),
})

// A Web app signing in with the code flow, refreshing, its secret sent as HTTP Basic (docs/auth.md,
// "Zitadel (the current provider)"). Zitadel's update takes the whole config, as it's made.
const appConfig = (addresses: ReturnType<typeof addressesFor>) => ({
	...addresses,
	responseTypes: ['OIDC_RESPONSE_TYPE_CODE'],
	grantTypes: ['OIDC_GRANT_TYPE_AUTHORIZATION_CODE', 'OIDC_GRANT_TYPE_REFRESH_TOKEN'],
	appType: 'OIDC_APP_TYPE_WEB',
	authMethodType: 'OIDC_AUTH_METHOD_TYPE_BASIC',
})

function sameSet(a: readonly string[], b: readonly string[]) {
	const inB = new Set(b)
	return new Set(a).size === inB.size && a.every((each) => inB.has(each))
}
