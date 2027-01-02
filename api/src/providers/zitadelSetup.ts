import { z } from 'zod'
import { SetupProblem, type SignInSetup } from '../auth/provider.js'
import { messageOf, TIMEOUT_MS, type ZitadelClient } from './zitadel.js'

// Sign-in set up through Zitadel by the site itself (docs/auth.md, "Zitadel (the current
// provider)"), with the personal access token of a service account that is Project Owner Global on
// the one project the site's owner made for it: the project role Zitadel's console offers, which
// can't read the organisation's accounts, so the owner is given `admin` when they sign in (live
// run, T-350).
// Zitadel's management API (v1).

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
	/** The organisation the project is in: its owner's, whose accounts alone can become admin. */
	orgId: z.string(),
	appId: z.string(),
	clientId: z.string(),
	clientSecret: z.string(),
	/** The site's addresses the app was last given. */
	origins: z.array(z.string()),
	/** Whether `admin` was given to the owner's account at their sign-in. Kept so it's given once:
	 * the owner taking it away in Zitadel later sticks. */
	firstAdminGiven: z.boolean(),
})
type Stored = z.infer<typeof stored>

const KEY_REFUSED =
	"Signing in isn't set up yet: Zitadel refused the site's personal access token (ZITADEL_SERVICE_TOKEN). It may have been deleted or have ended, or its service account may not be Project Owner Global on the site's project. Make a new personal access token for the service account in Zitadel, put it in the site's settings, then press Log in again."
const NO_PROJECT =
	"Signing in isn't set up yet: the site's service account isn't Project Owner Global on any project. In Zitadel, give it Project Owner Global on the project you made for the site, then press Log in again."
const MANY_PROJECTS =
	"Signing in isn't set up yet: the site's service account is Project Owner Global on more than one project. In Zitadel, leave it only on the project you made for the site, then press Log in again."

// What's read of Zitadel's answers. A list it has nothing in comes without its `result`.
const listOf = <T extends z.ZodType>(item: T) => z.object({ result: z.array(item).default([]) })
const project = z.object({ id: z.string(), details: z.object({ resourceOwner: z.string() }) })
// The user info read for the owner's sign-in; with the `urn:zitadel:iam:user:resourceowner` scope
// (zitadel.ts), the account's organisation.
const signedInUser = z.object({
	sub: z.string(),
	email: z.string().optional(),
	email_verified: z.boolean().optional(),
	'urn:zitadel:iam:user:resourceowner:id': z.string().optional(),
})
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

/** Zitadel refused the token: it's ended, deleted, or lacks the right. */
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

		isReady: (saved, origins) => sameSet(saved.origins, origins),

		// Steps in order, each reading first (docs/auth.md, "Zitadel (the current provider)"). What's
		// stored is used as it is: the project is looked for only when none is stored. The admin email
		// is needed now, though used at the owner's sign-in, so a site without it says so at once.
		async run(saved, origins, save) {
			const settings = setupSettings.parse(env)
			const token = settings.ZITADEL_SERVICE_TOKEN
			const missing = [
				...(token ? [] : ['ZITADEL_SERVICE_TOKEN']),
				...(settings.ADMIN_EMAIL || saved?.firstAdminGiven ? [] : ['ADMIN_EMAIL']),
			]
			if (!token || missing.length)
				return new SetupProblem(
					`Signing in isn't set up yet: the site's settings need ${missing.join(' and ')}.`,
				)
			const call = management(issuer(), token)
			try {
				const found = saved ?? (await findProject(call))
				if (found instanceof SetupProblem) return found
				const { projectId, orgId } = found
				await addAdminRole(call, projectId)
				return await appFor(call, { projectId, orgId, saved, origins, save })
			} catch (error) {
				if (error instanceof KeyRefused) return new SetupProblem(KEY_REFUSED)
				throw error
			}
		},

		// The owner is whoever signs in with the admin email, verified, from an account in the
		// project's organisation: anyone can register an account with someone else's address on
		// Zitadel's sign-in page but can't verify it, and another organisation's admin can make one
		// already verified (T-350). Given once.
		async signedIn(saved, userInfo, update) {
			if (saved.firstAdminGiven) return []
			const { ZITADEL_SERVICE_TOKEN: token, ADMIN_EMAIL: adminEmail } =
				setupSettings.parse(env)
			if (!token || !adminEmail) {
				// Taken away after setup, before the owner signed in: no one can be made admin.
				const missing = [
					...(token ? [] : ['ZITADEL_SERVICE_TOKEN']),
					...(adminEmail ? [] : ['ADMIN_EMAIL']),
				]
				console.warn(
					`The owner can't be made admin: the site's settings need ${missing.join(' and ')} until they sign in`,
				)
				return []
			}
			const person = signedInUser.parse(userInfo)
			if (
				person.email_verified !== true
				|| person['urn:zitadel:iam:user:resourceowner:id'] !== saved.orgId
				|| !sameEmail(person.email, adminEmail)
			)
				return []
			await giveAdmin(management(issuer(), token), person.sub, saved.projectId)
			await update((stored) => ({ ...stored, firstAdminGiven: true }))
			return [ADMIN_ROLE]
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
			throw new KeyRefused(`Zitadel refused the token: ${await messageOf(response)}`)
		if (!response.ok)
			throw new Error(
				`Zitadel's management API answered ${response.status} to ${method} ${path}: ${await messageOf(response)}`,
			)
		return answer.parse(await response.json())
	}
}

// Zitadel lists only the projects the token's rights name.
async function findProject(call: Call) {
	const { result } = await call('POST', 'projects/_search', {}, listOf(project))
	const [found, ...others] = result
	if (!found) return new SetupProblem(NO_PROJECT)
	if (others.length) return new SetupProblem(MANY_PROJECTS)
	return { projectId: found.id, orgId: found.details.resourceOwner }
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
		orgId,
		saved,
		origins,
		save,
	}: {
		projectId: string
		orgId: string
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
	const firstAdminGiven = saved?.firstAdminGiven ?? false
	if (!found || !config) {
		const made = await call(
			'POST',
			`projects/${projectId}/apps/oidc`,
			{ name: APP_NAME, ...appConfig(wanted) },
			madeApp,
		)
		const current = { projectId, orgId, ...made, origins: [...origins], firstAdminGiven }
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
			orgId,
			appId: found.id,
			clientId: config.clientId,
			clientSecret,
			origins: saved?.origins ?? [],
			firstAdminGiven,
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

// Read first: a sign-in cut off after giving it, before recording it, carries on. Zitadel refuses a
// second grant on the project, so an account given another role there by hand first is an accepted
// limit (docs/auth.md).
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

// An email's letters are compared without case, as Zitadel's own search does.
const sameEmail = (email: string | undefined, adminEmail: string) =>
	email !== undefined && email.trim().toLowerCase() === adminEmail.trim().toLowerCase()

function sameSet(a: readonly string[], b: readonly string[]) {
	const inB = new Set(b)
	return new Set(a).size === inB.size && a.every((each) => inB.has(each))
}
