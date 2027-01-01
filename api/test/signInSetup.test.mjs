// From api/: pnpm test, which builds dist/ first. Sign-in set up by the site itself on the first Sign in
// press (T-350, docs/auth.md, "Settings"), against a Zitadel of our own that answers as Zitadel does.
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { signIn } from '../dist/server/signIn.js'

const ISSUER = 'https://zitadel.test'
const TOKEN = 'the service key'
const OWNER = 'owner@example.test'
const SITE = 'https://site.test'

// Zitadel as the site's service user sees it: Project Owner on the projects listed, the
// organisation's accounts. Each call is recorded; `failing` makes the call of that number fail.
function fakeZitadel() {
	const zitadel = {
		users: [{ id: 'owner', email: OWNER, verified: true }],
		projects: [{ id: 'p1', roles: [], apps: [] }],
		grants: [],
		calls: [],
		failing: 0,
		made: 0,
	}
	const json = (status, body) =>
		new Response(JSON.stringify(body), {
			status,
			headers: { 'Content-Type': 'application/json' },
		})
	const project = (id) => zitadel.projects.find((each) => each.id === id)
	const routes = [
		[
			'POST /management/v1/users/_search',
			(body) => {
				const { emailAddress } = body.queries[0].emailQuery
				const found = zitadel.users.filter(
					(each) => each.email.toLowerCase() === emailAddress.toLowerCase(),
				)
				return json(200, {
					result: found.map((each) => ({
						id: each.id,
						human: { email: { email: each.email, isEmailVerified: each.verified } },
					})),
				})
			},
		],
		[
			'POST /management/v1/projects/_search',
			() =>
				json(
					200,
					zitadel.projects.length
						? { result: zitadel.projects.map(({ id }) => ({ id })) }
						: {},
				),
		],
		[
			'POST /management/v1/projects/(\\w+)/roles/_search',
			(_, [id]) => json(200, { result: project(id).roles.map((key) => ({ key })) }),
		],
		[
			'POST /management/v1/projects/(\\w+)/roles',
			(body, [id]) => {
				if (project(id).roles.includes(body.roleKey))
					return json(409, { message: 'exists' })
				project(id).roles.push(body.roleKey)
				return json(200, {})
			},
		],
		[
			'POST /management/v1/projects/(\\w+)/apps/_search',
			(_, [id]) =>
				json(200, {
					result: project(id).apps.map((each) => ({
						id: each.id,
						name: each.name,
						oidcConfig: {
							clientId: each.clientId,
							redirectUris: each.redirectUris,
							postLogoutRedirectUris: each.postLogoutRedirectUris,
						},
					})),
				}),
		],
		[
			'POST /management/v1/projects/(\\w+)/apps/oidc',
			(body, [id]) => {
				const n = ++zitadel.made
				const made = {
					id: `app${n}`,
					name: body.name,
					clientId: `client${n}`,
					secret: `secret${n}-1`,
					redirectUris: body.redirectUris,
					postLogoutRedirectUris: body.postLogoutRedirectUris,
					config: body,
				}
				project(id).apps.push(made)
				return json(200, {
					appId: made.id,
					clientId: made.clientId,
					clientSecret: made.secret,
				})
			},
		],
		[
			'POST /management/v1/projects/(\\w+)/apps/(\\w+)/oidc_config/_generate_client_secret',
			(_, [id, appId]) => {
				const app = project(id).apps.find((each) => each.id === appId)
				app.secret = `${app.secret.split('-')[0]}-${Number(app.secret.split('-')[1]) + 1}`
				return json(200, { clientSecret: app.secret })
			},
		],
		[
			'PUT /management/v1/projects/(\\w+)/apps/(\\w+)/oidc_config',
			(body, [id, appId]) => {
				const app = project(id).apps.find((each) => each.id === appId)
				if (
					JSON.stringify(app.redirectUris) === JSON.stringify(body.redirectUris)
					&& JSON.stringify(app.postLogoutRedirectUris)
						=== JSON.stringify(body.postLogoutRedirectUris)
				)
					return json(400, { message: 'Errors.NoChangesFound' })
				Object.assign(app, {
					redirectUris: body.redirectUris,
					postLogoutRedirectUris: body.postLogoutRedirectUris,
				})
				return json(200, {})
			},
		],
		[
			'POST /management/v1/users/grants/_search',
			(body) => {
				const { userId } = body.queries[0].userIdQuery
				const { projectId } = body.queries[1].projectIdQuery
				const found = zitadel.grants.filter(
					(each) => each.userId === userId && each.projectId === projectId,
				)
				return json(
					200,
					found.length ? { result: found.map(({ roleKeys }) => ({ roleKeys })) } : {},
				)
			},
		],
		[
			'POST /management/v1/users/(\\w+)/grants',
			(body, [userId]) => {
				if (
					zitadel.grants.some(
						(each) => each.userId === userId && each.projectId === body.projectId,
					)
				)
					return json(409, { message: 'Errors.UserGrant.AlreadyExists' })
				zitadel.grants.push({ userId, projectId: body.projectId, roleKeys: body.roleKeys })
				return json(200, {})
			},
		],
	]
	zitadel.fetch = async (input, init = {}) => {
		const url = new URL(input instanceof Request ? input.url : input)
		assert.equal(url.origin, ISSUER, `only Zitadel is called: ${url}`)
		if (url.pathname === '/.well-known/openid-configuration')
			return json(200, {
				issuer: ISSUER,
				authorization_endpoint: `${ISSUER}/oauth/v2/authorize`,
				token_endpoint: `${ISSUER}/oauth/v2/token`,
				userinfo_endpoint: `${ISSUER}/oidc/v1/userinfo`,
				jwks_uri: `${ISSUER}/oauth/v2/keys`,
				end_session_endpoint: `${ISSUER}/oidc/v1/end_session`,
			})
		const called = `${init.method} ${url.pathname}`
		zitadel.calls.push(called)
		await new Promise((resolve) => setTimeout(resolve, 1))
		if (zitadel.calls.length === zitadel.failing) return json(500, { message: 'down' })
		if (init.headers.Authorization !== `Bearer ${TOKEN}`) return json(401, { message: 'no' })
		for (const [route, answer] of routes) {
			const match = new RegExp(`^${route}$`).exec(called)
			if (match) return answer(JSON.parse(init.body), match.slice(1))
		}
		throw new Error(`Not a call Zitadel was expected to get: ${called}`)
	}
	return zitadel
}

let zitadel, warned
const realFetch = globalThis.fetch
const realWarn = console.warn
const realError = console.error
beforeEach(() => {
	zitadel = fakeZitadel()
	globalThis.fetch = zitadel.fetch
	warned = []
	console.warn = (...words) => warned.push(words.join(' '))
	console.error = (...words) => warned.push(words.join(' '))
})
afterEach(() => {
	globalThis.fetch = realFetch
	console.warn = realWarn
	console.error = realError
})

// A site whose host names no sign-in settings but those the Deploy button's form asks for.
function site(settings = {}) {
	const env = {
		DB: createMemoryD1(),
		APP_ORIGINS: SITE,
		OIDC_ISSUER: ISSUER,
		ZITADEL_SERVICE_TOKEN: TOKEN,
		ADMIN_EMAIL: OWNER,
		SESSION_SECRET: 'a secret of at least 32 characters',
		...settings,
	}
	const press = async () => {
		const running = []
		const response = await signIn(
			new Request(`${env.APP_ORIGINS.split(',')[0]}/auth/login`),
			env,
			(promise) => running.push(promise),
			'login',
		)
		await Promise.allSettled(running)
		const body = await response.text()
		assert.ok(!body.includes(OWNER), "the owner's email is never shown")
		return { status: response.status, body, location: response.headers.get('Location') }
	}
	return { env, press }
}

// Signing in goes ahead at Zitadel, with this app.
function signsInWith({ status, location }, clientId, origin = SITE) {
	assert.equal(status, 302)
	const address = new URL(location)
	assert.equal(address.origin + address.pathname, `${ISSUER}/oauth/v2/authorize`)
	assert.equal(address.searchParams.get('client_id'), clientId)
	assert.equal(address.searchParams.get('redirect_uri'), `${origin}/auth/callback`)
}

const onlyApp = () => {
	const [app, ...others] = zitadel.projects[0].apps
	assert.equal(others.length, 0, 'one app')
	return app
}

const storedSettings = async (env) =>
	(await env.DB.prepare('SELECT settings FROM sign_in_settings').all()).results[0]?.settings

test('the first press sets sign-in up and signs in with what it made', async () => {
	const { env, press } = site()
	signsInWith(await press(), 'client1')
	const app = onlyApp()
	assert.equal(app.name, 'Sitefreq')
	assert.deepEqual(app.redirectUris, [`${SITE}/auth/callback`])
	assert.deepEqual(app.postLogoutRedirectUris, [`${SITE}/`])
	assert.deepEqual(app.config.grantTypes, [
		'OIDC_GRANT_TYPE_AUTHORIZATION_CODE',
		'OIDC_GRANT_TYPE_REFRESH_TOKEN',
	])
	assert.equal(app.config.authMethodType, 'OIDC_AUTH_METHOD_TYPE_BASIC')
	assert.deepEqual(zitadel.projects[0].roles, ['admin'])
	assert.deepEqual(zitadel.grants, [{ userId: 'owner', projectId: 'p1', roleKeys: ['admin'] }])
	const kept = await storedSettings(env)
	assert.ok(!kept.includes(app.secret) && !kept.includes('client1'), 'kept sealed')

	zitadel.calls = []
	signsInWith(await press(), 'client1')
	assert.deepEqual(zitadel.calls, [], 'a set-up site calls Zitadel only to sign in')
})

test('a press stopped at any call is carried on by the next, making nothing twice', async () => {
	const { press } = site()
	await press()
	const steps = zitadel.calls.length
	for (let failing = 1; failing <= steps; failing++) {
		zitadel = fakeZitadel()
		globalThis.fetch = zitadel.fetch
		zitadel.failing = failing
		const { press: pressAt } = site()
		const stopped = await pressAt()
		assert.equal(stopped.status, 500, `stopped at call ${failing}`)
		zitadel.failing = 0
		const carried = await pressAt()
		signsInWith(carried, onlyApp().clientId)
		assert.deepEqual(zitadel.projects[0].roles, ['admin'])
		assert.equal(zitadel.grants.length, 1)
	}
})

test('setup stopped after the app was made keeps the secret it was given, and makes no second app', async () => {
	const { press } = site()
	zitadel.failing = 7 // the owner, the project, its roles, the role added, its apps, the app made: then
	assert.equal((await press()).status, 500)
	zitadel.failing = 0
	signsInWith(await press(), 'client1')
	assert.equal(onlyApp().secret, 'secret1-1', 'the secret given with the app was kept')
})

test('stored settings lost, or sealed with an old secret, get the same app a new secret', async () => {
	const { env, press } = site()
	await press()
	await env.DB.prepare('UPDATE sign_in_settings SET settings = NULL').run()
	signsInWith(await press(), 'client1')
	assert.equal(onlyApp().secret, 'secret1-2')

	env.SESSION_SECRET = 'another secret of at least 32 characters'
	signsInWith(await press(), 'client1')
	assert.equal(onlyApp().secret, 'secret1-3')
	assert.equal(zitadel.grants.length, 1)
	assert.ok(warned.some((line) => line.includes("won't open")))
})

test("the site's addresses changed: the app's follow, once", async () => {
	const { env, press } = site()
	await press()
	env.APP_ORIGINS = `${SITE},https://www.site.test`
	zitadel.calls = []
	signsInWith(await press(), 'client1')
	assert.deepEqual(onlyApp().redirectUris, [
		`${SITE}/auth/callback`,
		'https://www.site.test/auth/callback',
	])
	assert.deepEqual(onlyApp().postLogoutRedirectUris, [`${SITE}/`, 'https://www.site.test/'])
	assert.ok(zitadel.calls.includes('PUT /management/v1/projects/p1/apps/app1/oidc_config'))
	assert.ok(
		!zitadel.calls.includes('POST /management/v1/users/_search'),
		'the owner is not looked for again',
	)
	zitadel.calls = []
	signsInWith(await press(), 'client1')
	assert.deepEqual(zitadel.calls, [])
})

test('after setup, the owner changing their email at Zitadel stops nothing', async () => {
	const { env, press } = site()
	await press()
	zitadel.users[0].email = 'elsewhere@example.test'
	env.APP_ORIGINS = 'https://new.site.test'
	signsInWith(await press(), 'client1', 'https://new.site.test')
})

// Zitadel refuses an update that changes nothing, so a press cut off after updating the app, before
// recording it, mustn't send the same update again.
test('an address update that reached Zitadel but was not recorded carries on', async () => {
	const { env, press } = site()
	await press()
	env.APP_ORIGINS = 'https://new.site.test'
	Object.assign(onlyApp(), {
		redirectUris: ['https://new.site.test/auth/callback'],
		postLogoutRedirectUris: ['https://new.site.test/'],
	})
	zitadel.calls = []
	signsInWith(await press(), 'client1', 'https://new.site.test')
	assert.ok(!zitadel.calls.some((call) => call.startsWith('PUT')))
})

test('each problem says its fix, saves nothing new, and the next press after the fix carries on', async () => {
	const problems = [
		[
			{ ZITADEL_SERVICE_TOKEN: undefined },
			/settings need ZITADEL_SERVICE_TOKEN\./,
			(env) => (env.ZITADEL_SERVICE_TOKEN = TOKEN),
		],
		[
			{ ADMIN_EMAIL: undefined },
			/settings need ADMIN_EMAIL\./,
			(env) => (env.ADMIN_EMAIL = OWNER),
		],
		[
			{ ZITADEL_SERVICE_TOKEN: 'an ended key' },
			/Zitadel refused the site's key/,
			(env) => (env.ZITADEL_SERVICE_TOKEN = TOKEN),
		],
		[
			{},
			/no account .* has the admin email \(ADMIN_EMAIL\), verified/,
			null,
			() => (zitadel.users = []),
		],
		[{}, /no account .* verified/, null, () => (zitadel.users[0].verified = false)],
		[
			{},
			/more than one account/,
			null,
			() => zitadel.users.push({ id: 'twin', email: OWNER, verified: true }),
		],
		[{}, /isn't Project Owner on any project/, null, () => (zitadel.projects = [])],
		[
			{},
			/Project Owner on more than one project/,
			null,
			() => zitadel.projects.push({ id: 'p2', roles: [], apps: [] }),
		],
	]
	for (const [settings, says, fixSetting, breakZitadel] of problems) {
		zitadel = fakeZitadel()
		globalThis.fetch = zitadel.fetch
		const before = structuredClone({ users: zitadel.users, projects: zitadel.projects })
		breakZitadel?.()
		const { env, press } = site(settings)
		const answer = await press()
		assert.equal(answer.status, 503)
		assert.match(answer.body, says)
		assert.equal(await storedSettings(env), null)
		fixSetting?.(env)
		if (breakZitadel) Object.assign(zitadel, structuredClone(before))
		signsInWith(await press(), 'client1')
	}
})

test("an unverified account with the owner's address doesn't count", async () => {
	zitadel.users.push({ id: 'stranger', email: OWNER.toUpperCase(), verified: false })
	const { press } = site()
	signsInWith(await press(), 'client1')
	assert.deepEqual(zitadel.grants, [{ userId: 'owner', projectId: 'p1', roleKeys: ['admin'] }])
})

test("the host's settings win as a group: nothing is set up", async () => {
	const { env, press } = site({
		OIDC_CLIENT_ID: 'by-hand',
		OIDC_CLIENT_SECRET: 'by hand',
		ZITADEL_PROJECT_ID: 'p9',
	})
	signsInWith(await press(), 'by-hand')
	assert.deepEqual(zitadel.calls, [])
	assert.equal(await storedSettings(env), undefined)
})

test('two presses at once: one sets up, the other is asked to try again', async () => {
	const { press } = site()
	const [first, second] = await Promise.all([press(), press()])
	const answers = [first, second].sort((a, b) => a.status - b.status)
	signsInWith(answers[0], 'client1')
	assert.equal(answers[1].status, 503)
	assert.match(answers[1].body, /being set up/)
	onlyApp()
})
