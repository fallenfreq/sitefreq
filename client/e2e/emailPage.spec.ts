import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { fakeReplies, Refusal, type Json, type Reply } from './helpers'

// The Email page (T-342). No check can sign in, so the admin's session and the server's answers are
// faked; api/test/email.test.mjs has the server's, and sending.

type MailAccount = Record<'server' | 'userName', string> & { port: number }
type From = Record<'fromName' | 'fromAddress', string>
type SentWith = 'mailAccount' | 'cloudflare'
type Settings = From & { isOn: boolean; sentWith: SentWith; mailAccount: MailAccount | null }
const saved: Settings = {
	isOn: true,
	sentWith: 'mailAccount',
	fromName: 'My shop',
	fromAddress: 'shop@example.test',
	mailAccount: { server: 'smtp.example.test', port: 587, userName: 'shop' },
}
const onCloudflare: Settings = { ...saved, sentWith: 'cloudflare', mailAccount: null }
const ready = { state: { ready: true }, waiting: null }
/** The ways a site offers when its config has Cloudflare's binding. */
const withCloudflare: SentWith[] = ['cloudflare', 'mailAccount']

/** The page open, on a server that keeps what's saved. `sent` has each change, in order. Without
 * `ways`, the site offers a mail account alone. */
async function openEmail(
	page: Page,
	settings: Settings | null,
	more: Record<string, Reply> = {},
	ways: SentWith[] = ['mailAccount'],
) {
	const kept = { settings, alertsTo: settings ? ['admin@example.test'] : [] }
	const sent: { call: string; input: Json }[] = []
	const set = (change: Partial<Settings>) => {
		if (kept.settings) kept.settings = { ...kept.settings, ...change }
	}
	// The server's own check has the types each call takes.
	const takes =
		<Input extends Json>(call: string, save: (input: Input) => void) =>
		(_: string, input: Json) => {
			sent.push({ call, input })
			save(input as Input)
			return null
		}
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'adminEmail.get': () => ({
			settings: kept.settings,
			ways,
			startsFrom: 'My site',
			people: { siteProblem: kept.alertsTo },
		}),
		'adminEmail.state': ready,
		'adminEmail.setUp': takes(
			'setUp',
			({
				sentWith,
				fromName,
				fromAddress,
				...account
			}: From & { sentWith: SentWith } & Partial<MailAccount>) => {
				const { server, port, userName } = account
				const mailAccount = server && port && userName ? { server, port, userName } : null
				kept.settings = { isOn: true, sentWith, fromName, fromAddress, mailAccount }
				kept.alertsTo = ['admin@example.test']
			},
		),
		'adminEmail.changeWay': takes(
			'changeWay',
			({ sentWith, server, port, userName }: { sentWith: SentWith } & Partial<MailAccount>) =>
				set({
					sentWith,
					...(server && port && userName && { mailAccount: { server, port, userName } }),
				}),
		),
		'adminEmail.saveFrom': takes('saveFrom', (from: From) => set(from)),
		'adminEmail.savePeople': takes('savePeople', (people: { addresses: string[] }) => {
			kept.alertsTo = people.addresses
		}),
		'adminEmail.turn': takes('turn', (turned: { isOn: boolean }) => set(turned)),
		'adminEmail.sendTest': () => ({ sentTo: kept.alertsTo }),
		...more,
	})
	await page.goto('/admin/email')
	return sent
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const change = (page: Page, setting: string) =>
	button(page, 'Change').and(page.getByRole('button', { description: setting }))

test('email is set up with a mail account, then shown as a summary', async ({ page }) => {
	const sent = await openEmail(page, null)
	await expect(page.getByRole('switch', { name: 'Send email from this site' })).toHaveCount(0)
	await button(page, 'Set up').click()
	await button(page, 'Cancel').click()
	await expect(button(page, 'Set up')).toBeFocused()
	await page.keyboard.press('Enter')
	await expect(page.getByLabel('Server')).toBeFocused()
	await expect(page.getByLabel('From name')).toHaveValue('My site')
	await page.keyboard.type('smtp.example.test')
	await page.getByLabel('User name').fill('shop')
	await page.getByLabel('Password').fill('secret words')
	await page.getByLabel('From address').fill('shop@example.test')
	await button(page, 'Turn on').click()

	const onOff = page.getByRole('switch', { name: 'Send email from this site' })
	await expect(onOff).toBeChecked()
	await expect(onOff).toBeFocused()
	await expect(page.getByText('smtp.example.test')).toBeVisible()
	await expect(page.getByText('shop@example.test')).toBeVisible()
	await expect(page.getByText('admin@example.test')).toBeVisible()
	await expect(page.getByRole('textbox')).toHaveCount(0)
	expect(sent).toEqual([
		{
			call: 'setUp',
			input: {
				sentWith: 'mailAccount',
				server: 'smtp.example.test',
				port: 465,
				userName: 'shop',
				password: 'secret words',
				fromName: 'My site',
				fromAddress: 'shop@example.test',
			},
		},
	])
})

test('a refused sign-in says why, and what was typed stays', async ({ page }) => {
	const refused = 'The mail account refused the user name or password.'
	await openEmail(page, saved, {
		'adminEmail.changeWay': new Refusal('PRECONDITION_FAILED', refused),
	})
	await change(page, 'Sent with').click()
	await page.getByLabel('Password').fill('wrong')
	await button(page, 'Save').click()
	await expect(page.getByRole('alert')).toHaveText(refused)
	await expect(page.getByLabel('Password')).toHaveValue('wrong')
})

test('each setting is changed in its place, and only it is sent', async ({ page }) => {
	const sent = await openEmail(page, saved)
	await change(page, 'Sent with').click()
	await page.getByLabel('Port').fill('465')
	await button(page, 'Save').click()
	await expect(change(page, 'Sent with')).toBeFocused()

	await change(page, 'From').click()
	await page.getByLabel('From name').fill('Our shop')
	await button(page, 'Save').click()
	await expect(page.getByText('Our shop')).toBeVisible()

	await change(page, 'Send to').click()
	await page.getByLabel('Send to').fill('someone@example.test')
	await button(page, 'Save').click()
	await expect(page.getByText('someone@example.test')).toBeVisible()

	expect(sent).toEqual([
		// The saved password stays, as none was typed.
		{
			call: 'changeWay',
			input: {
				sentWith: 'mailAccount',
				server: 'smtp.example.test',
				port: 465,
				userName: 'shop',
				password: null,
			},
		},
		{ call: 'saveFrom', input: { fromName: 'Our shop', fromAddress: 'shop@example.test' } },
		{
			call: 'savePeople',
			input: { kind: 'siteProblem', addresses: ['someone@example.test'] },
		},
	])
})

test('a save that ends while something else is typed in leaves the typing be', async ({ page }) => {
	await openEmail(page, saved)
	let answer!: () => void
	const held = new Promise<void>((done) => (answer = done))
	await page.route('**/trpc/adminEmail.changeWay*', async (route) => {
		await held
		await route.fallback()
	})
	await change(page, 'Sent with').click()
	await button(page, 'Save').click()
	await change(page, 'From').click()
	await expect(page.getByLabel('From name')).toBeFocused()
	answer()
	await expect(change(page, 'Sent with')).toBeVisible()
	await expect(page.getByLabel('From name')).toBeFocused()
})

test('cancelled, nothing changes and the boxes start again from what is saved', async ({
	page,
}) => {
	const sent = await openEmail(page, saved)
	await change(page, 'From').click()
	await page.getByLabel('From name').fill('Something else')
	await button(page, 'Cancel').click()
	await expect(change(page, 'From')).toBeFocused()
	await expect(page.getByText('My shop')).toBeVisible()
	await change(page, 'From').click()
	await expect(page.getByLabel('From name')).toHaveValue('My shop')
	expect(sent).toEqual([])
})

test('a test says who it went to, or why it was not sent', async ({ page }) => {
	await openEmail(page, saved)
	await button(page, 'Send a test').click()
	await expect(page.getByText('Test sent to admin@example.test')).toBeVisible()
	await fakeReplies(page, {
		'adminEmail.sendTest': () =>
			new Refusal('PRECONDITION_FAILED', 'The password was refused.'),
	})
	await button(page, 'Send a test').click()
	await expect(page.getByText('Test not sent. The password was refused.')).toBeVisible()
	await expect(button(page, 'Try again')).toBeVisible()
	// It was about the settings as they were.
	await change(page, 'From').click()
	await expect(page.getByText('Test not sent')).toHaveCount(0)
})

test('turned off, only the switch shows', async ({ page }) => {
	const sent = await openEmail(page, saved)
	const onOff = page.getByRole('switch', { name: 'Send email from this site' })
	await onOff.focus()
	await page.keyboard.press('Space')
	await expect(onOff).not.toBeChecked()
	await expect(button(page, 'Change')).toHaveCount(0)
	await expect(button(page, 'Send a test')).toHaveCount(0)
	// It kept focus while it saved.
	await page.keyboard.press('Space')
	await expect(onOff).toBeChecked()
	await expect(page.getByText('smtp.example.test')).toBeVisible()
	expect(sent.map(({ input }) => input)).toEqual([{ isOn: false }, { isOn: true }])
})

test('offered Cloudflare, the way is chosen first, and the account asks only when chosen', async ({
	page,
}) => {
	const sent = await openEmail(page, null, {}, withCloudflare)
	await expect(page.getByText('With Cloudflare or your own mail account')).toBeVisible()
	await button(page, 'Set up').click()
	await expect(page.getByRole('heading', { name: 'Set up email' })).toBeVisible()
	const cloudflare = page.getByRole('radio', { name: 'Cloudflare' })
	const account = page.getByRole('radio', { name: 'Your mail account' })
	await expect(cloudflare).not.toBeChecked()
	await expect(account).not.toBeChecked()
	await expect(page.getByLabel('Server')).toHaveCount(0)
	await account.check()
	await expect(page.getByLabel('Server')).toBeVisible()
	await cloudflare.check()
	await expect(page.getByLabel('Server')).toHaveCount(0)
	await page.getByLabel('From address').fill('shop@example.test')
	await button(page, 'Turn on').click()
	await expect(page.getByText('Ready', { exact: true })).toBeVisible()
	expect(sent).toEqual([
		{
			call: 'setUp',
			input: {
				sentWith: 'cloudflare',
				fromName: 'My site',
				fromAddress: 'shop@example.test',
			},
		},
	])
})

test("without Cloudflare's binding, set up asks for the mail account alone", async ({ page }) => {
	await openEmail(page, null)
	await expect(
		page.getByText('With your own mail account: Zoho, Gmail or any SMTP'),
	).toBeVisible()
	await button(page, 'Set up').click()
	await expect(page.getByRole('radio')).toHaveCount(0)
	await expect(page.getByLabel('Server')).toBeVisible()
})

test("Cloudflare's state shows beside it, with a link only where there is something to do", async ({
	page,
}) => {
	const states: Json[] = [
		{ ready: false, words: 'Not ready yet', hostLink: null },
		{
			ready: false,
			words: 'Not ready yet: a DNS record is in the way',
			hostLink: {
				words: "See Cloudflare's email sending settings",
				address: 'https://dash.cloudflare.com/?to=/:account/email-service/sending',
			},
		},
		// Said as the Logs page says it.
		{ ready: false, keyProblem: { why: 'none' } },
	]
	let now: Json = { ready: true }
	await openEmail(
		page,
		onCloudflare,
		{ 'adminEmail.state': () => ({ state: now, waiting: null }) },
		withCloudflare,
	)
	await expect(page.getByText('Cloudflare', { exact: true })).toBeVisible()
	await expect(page.getByText('Ready', { exact: true })).toBeVisible()
	const [recordsGoingIn, inTheWay, noKey] = states
	now = recordsGoingIn ?? null
	await page.reload()
	await expect(page.getByText('Not ready yet', { exact: true })).toBeVisible()
	await expect(page.getByRole('link', { name: /Cloudflare|Hosting page/ })).toHaveCount(0)
	now = inTheWay ?? null
	await page.reload()
	await expect(
		page.getByRole('link', { name: "See Cloudflare's email sending settings" }),
	).toHaveAttribute('href', 'https://dash.cloudflare.com/?to=/:account/email-service/sending')
	now = noKey ?? null
	await page.reload()
	await expect(page.getByText("The site's key to its host hasn't been added yet.")).toBeVisible()
	await expect(
		page.getByRole('link', { name: 'Add the key on the Hosting page' }),
	).toHaveAttribute('href', '/admin/hosting')
})

test("a set-up refused for the site's key to its host says why, and where to add it", async ({
	page,
}) => {
	const none = { why: 'none' }
	const refused = new Refusal(
		'PRECONDITION_FAILED',
		"The site's key to its host can't be used: none",
		null,
		none,
	)
	await openEmail(page, null, { 'adminEmail.setUp': refused }, withCloudflare)
	await button(page, 'Set up').click()
	await page.getByRole('radio', { name: 'Cloudflare' }).check()
	await page.getByLabel('From address').fill('shop@example.test')
	await button(page, 'Turn on').click()
	await expect(
		page.getByText(
			"The site's key to its host hasn't been added yet. Add the key on the Hosting page.",
		),
	).toBeVisible()
})

test("the page loads when Cloudflare's state can't be read; that row says so", async ({ page }) => {
	await openEmail(
		page,
		onCloudflare,
		{ 'adminEmail.state': new Refusal('INTERNAL_SERVER_ERROR', 'Cloudflare answered 500') },
		withCloudflare,
	)
	await expect(page.getByText('shop@example.test')).toBeVisible()
	await expect(page.getByText("Its state couldn't be loaded.")).toBeVisible()
	// Why, as for any read that fails.
	await expect(
		page.getByText('Something went wrong on our side. Please try again.'),
	).toBeVisible()
})

test('an alerts address still to be confirmed says so', async ({ page }) => {
	await openEmail(
		page,
		onCloudflare,
		{
			'adminEmail.state': {
				state: { ready: true },
				waiting: {
					addresses: ['admin@example.test'],
					words: 'Waiting for you to confirm: Cloudflare has emailed a link',
				},
			},
		},
		withCloudflare,
	)
	await expect(
		page.getByText('Waiting for you to confirm: Cloudflare has emailed a link'),
	).toBeVisible()
})

test('changing the way is one save, asking for a password when none was saved', async ({
	page,
}) => {
	const sent = await openEmail(page, onCloudflare, {}, withCloudflare)
	await change(page, 'Sent with').click()
	await expect(page.getByRole('radio', { name: 'Cloudflare' })).toBeChecked()
	await expect(page.getByLabel('Server')).toHaveCount(0)
	await page.getByRole('radio', { name: 'Your mail account' }).check()
	// None was saved, so it asks for the password.
	await expect(page.getByLabel('Password')).toHaveAttribute('required', '')
	await page.getByLabel('Server').fill('smtp.example.test')
	await page.getByLabel('User name').fill('shop')
	await page.getByLabel('Password').fill('secret words')
	await button(page, 'Save').click()
	await expect(page.getByText('smtp.example.test')).toBeVisible()
	expect(sent).toEqual([
		{
			call: 'changeWay',
			input: {
				sentWith: 'mailAccount',
				server: 'smtp.example.test',
				port: 465,
				userName: 'shop',
				password: 'secret words',
			},
		},
	])
})

test('saved as Cloudflare but no longer offered, the form opens on the mail account and switches', async ({
	page,
}) => {
	const sent = await openEmail(page, onCloudflare)
	await change(page, 'Sent with').click()
	// Only the mail account is offered, so its fields show at once.
	await expect(page.getByRole('radio')).toHaveCount(0)
	await expect(page.getByLabel('Password')).toHaveAttribute('required', '')
	await page.getByLabel('Server').fill('smtp.example.test')
	await page.getByLabel('User name').fill('shop')
	await page.getByLabel('Password').fill('secret words')
	await button(page, 'Save').click()
	await expect(page.getByText('smtp.example.test')).toBeVisible()
	expect(sent).toEqual([
		{
			call: 'changeWay',
			input: {
				sentWith: 'mailAccount',
				server: 'smtp.example.test',
				port: 465,
				userName: 'shop',
				password: 'secret words',
			},
		},
	])
})
