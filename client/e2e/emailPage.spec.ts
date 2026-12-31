import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { fakeReplies, Refusal, type Json, type Reply } from './helpers'

// The Email page (T-342). No check can sign in, so the admin's session and the server's answers are
// faked; api/test/email.test.mjs has the server's, and sending.

type MailAccount = Record<'server' | 'userName', string> & { port: number }
type From = Record<'fromName' | 'fromAddress', string>
type Settings = From & { isOn: boolean; mailAccount: MailAccount }
const saved: Settings = {
	isOn: true,
	fromName: 'My shop',
	fromAddress: 'shop@example.test',
	mailAccount: { server: 'smtp.example.test', port: 587, userName: 'shop' },
}

/** The page open, on a server that keeps what's saved. `sent` has each change, in order. */
async function openEmail(page: Page, settings: Settings | null, more: Record<string, Reply> = {}) {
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
			startsFrom: 'My site',
			people: { siteProblem: kept.alertsTo },
		}),
		'adminEmail.setUp': takes(
			'setUp',
			({ server, port, userName, fromName, fromAddress }: MailAccount & From) => {
				const mailAccount = { server, port, userName }
				kept.settings = { isOn: true, fromName, fromAddress, mailAccount }
				kept.alertsTo = ['admin@example.test']
			},
		),
		'adminEmail.changeMailAccount': takes(
			'changeMailAccount',
			({ server, port, userName }: MailAccount) =>
				set({ mailAccount: { server, port, userName } }),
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
		'adminEmail.changeMailAccount': new Refusal('PRECONDITION_FAILED', refused),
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
		{ call: 'changeMailAccount', input: { ...saved.mailAccount, port: 465, password: null } },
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
	await page.route('**/trpc/adminEmail.changeMailAccount*', async (route) => {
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
