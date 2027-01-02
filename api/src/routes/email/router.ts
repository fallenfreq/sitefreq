import { TRPCError } from '@trpc/server'
import { createSelectSchema } from 'drizzle-orm/zod'
import { z } from 'zod'
import { adminProcedure, router } from '../../config/trpc.js'
import type { Db } from '../../db.js'
import { ValidationError } from '../../domain/errors.js'
import { readSiteData } from '../../domain/siteData/siteData.js'
import {
	changeEmailSettings,
	changeWay,
	emailKinds,
	emailPeopleFor,
	EmailRefused,
	emailWays,
	notSetUp,
	peopleFor,
	readEmailSettings,
	savePeople,
	senderFor,
	setupFor,
	turnOnWith,
	wayOf,
} from '../../email/index.js'
import type { EmailWay } from '../../email/sender.js'
import { errorForLogs } from '../../errorForLogs.js'
import { hostingOf, HostKeyUnusable } from '../../hosting/index.js'
import { nameRule } from '../../lib/index.js'
import { emailMailAccount, emailPeople, emailSettings } from '../../schemas/email.js'

// The Email page's calls (docs/hosting.md, "Email"). Admins only. A password goes in and never out.

const address = (column: z.ZodString) =>
	z.string().trim().pipe(column).pipe(z.email('Must be an email address'))

const settingsIn = createSelectSchema(emailSettings, { fromName: nameRule, fromAddress: address })
const accountIn = createSelectSchema(emailMailAccount, {
	server: (column) =>
		z
			.string()
			.trim()
			.toLowerCase()
			.pipe(column.regex(z.regexes.hostname, 'Must be a server, such as smtp.example.com')),
	port: (column) => column.min(1).max(65535),
	userName: nameRule,
})
const peopleIn = createSelectSchema(emailPeople, { address })
const from = settingsIn.pick({ fromName: true, fromAddress: true })
const mailAccount = accountIn.pick({ server: true, port: true, userName: true })
const password = z.string().min(1, "Can't be empty").max(1000)
// A way, as each is chosen under "Sent with".
const mailAccountWay = z.object({ sentWith: z.literal('mailAccount'), ...mailAccount.shape })
const cloudflareWay = z.object({ sentWith: z.literal('cloudflare') })

/** More than a site's alerts have use for, and what one email may be sent to. */
const MAX_PEOPLE = 20

// Why an email couldn't be sent goes to the page in words, and what the server said to the logs.
async function refusedToPage<T>(work: Promise<T>): Promise<T> {
	try {
		return await work
	} catch (error) {
		// The page says why the key can't be used, as it says it everywhere (config/trpc.ts).
		if (error instanceof HostKeyUnusable)
			throw new TRPCError({
				code: 'PRECONDITION_FAILED',
				message: error.message,
				cause: error,
			})
		if (!(error instanceof EmailRefused)) throw error
		console.warn('Email refused:', errorForLogs(error.cause ?? error))
		throw new TRPCError({ code: 'PRECONDITION_FAILED', message: error.message })
	}
}

const setupOf = (db: Db, env: unknown, sentWith: EmailWay['sentWith']) =>
	setupFor(sentWith, env, hostingOf(db, env))

// A way is saved only once it can send, the From address's step is done and those who get alerts
// may be sent to, so a refusal leaves nothing saved.
async function saveWay(
	db: Db,
	env: unknown,
	way: EmailWay,
	{ fromAddress, people }: { fromAddress: string; people: string[] },
	save: () => Promise<void>,
): Promise<void> {
	const setup = setupOf(db, env, way.sentWith)
	await refusedToPage(senderFor(way, env).check())
	await refusedToPage(setup.prepare(fromAddress))
	await refusedToPage(setup.allow(people))
	await save()
}

const settingsOrNotSetUp = async (db: Db) => {
	const settings = await readEmailSettings(db)
	if (!settings) throw notSetUp()
	return settings
}

export const adminEmailRouter = router({
	// From the site's own data alone, so the page loads whatever its host says.
	get: adminProcedure.query(async ({ ctx }) => {
		const [settings, people] = await Promise.all([
			readEmailSettings(ctx.db),
			peopleFor(ctx.db, 'siteProblem'),
		])
		return {
			settings,
			ways: emailWays(ctx.env),
			// What it's set up with, unless changed.
			startsFrom: (await readSiteData(ctx.db)).platforms.siteTitle,
			people: { siteProblem: people },
		}
	}),

	// Whether the way saved is ready to send, and who still waits to be sent to; null until it's set
	// up. A refusal is a state; a fault fails this alone. One setup, so the key is read once.
	state: adminProcedure.query(async ({ ctx }) => {
		const settings = await readEmailSettings(ctx.db)
		if (!settings) return null
		const setup = setupOf(ctx.db, ctx.env, settings.sentWith)
		const [state, waiting] = await Promise.all([
			setup.state(settings.fromAddress),
			setup.waiting(await peopleFor(ctx.db, 'siteProblem')),
		])
		return { state, waiting }
	}),

	// It's checked before it's saved, so what's saved works. Alerts start with whoever set it up,
	// unless there are some already.
	setUp: adminProcedure
		.input(
			z.discriminatedUnion('sentWith', [
				z.object({ ...mailAccountWay.shape, password, ...from.shape }),
				z.object({ ...cloudflareWay.shape, ...from.shape }),
			]),
		)
		.mutation(async ({ ctx, input: { fromName, fromAddress, ...sent } }) => {
			const way = await refusedToPage(wayOf(ctx.db, ctx.env, sent))
			const saved = await peopleFor(ctx.db, 'siteProblem')
			const people = saved.length || ctx.user.email === null ? saved : [ctx.user.email]
			await saveWay(ctx.db, ctx.env, way, { fromAddress, people }, async () => {
				await turnOnWith(ctx.db, ctx.env, way, { fromName, fromAddress })
				if (!saved.length && people.length) await savePeople(ctx.db, 'siteProblem', people)
			})
		}),

	// One save changes the way. A mail account with no password keeps the one saved.
	changeWay: adminProcedure
		.input(
			z.discriminatedUnion('sentWith', [
				z.object({ ...mailAccountWay.shape, password: password.nullable() }),
				cloudflareWay,
			]),
		)
		.mutation(async ({ ctx, input }) => {
			const { fromAddress } = await settingsOrNotSetUp(ctx.db)
			const way = await refusedToPage(wayOf(ctx.db, ctx.env, input))
			const people = await peopleFor(ctx.db, 'siteProblem')
			await saveWay(ctx.db, ctx.env, way, { fromAddress, people }, () =>
				changeWay(ctx.db, ctx.env, way),
			)
		}),

	saveFrom: adminProcedure.input(from).mutation(async ({ ctx, input }) => {
		const { sentWith } = await settingsOrNotSetUp(ctx.db)
		await refusedToPage(setupOf(ctx.db, ctx.env, sentWith).prepare(input.fromAddress))
		await changeEmailSettings(ctx.db, input)
	}),

	turn: adminProcedure
		.input(z.object({ isOn: settingsIn.shape.isOn }))
		.mutation(({ ctx, input: { isOn } }) => changeEmailSettings(ctx.db, { isOn })),

	savePeople: adminProcedure
		.input(
			z.object({
				kind: z.enum(emailKinds),
				addresses: z.array(peopleIn.shape.address).min(1).max(MAX_PEOPLE),
			}),
		)
		// Let be sent to first, so a refusal leaves nothing saved.
		.mutation(async ({ ctx, input: { kind, addresses } }) => {
			const settings = await readEmailSettings(ctx.db)
			if (settings)
				await refusedToPage(setupOf(ctx.db, ctx.env, settings.sentWith).allow(addresses))
			await savePeople(ctx.db, kind, addresses)
		}),

	// To those who get alerts, as one would go.
	sendTest: adminProcedure.mutation(async ({ ctx }) => {
		const { siteTitle } = (await readSiteData(ctx.db)).platforms
		const sentTo = await refusedToPage(
			emailPeopleFor(ctx.db, ctx.env, 'siteProblem', {
				subject: `Test email from ${siteTitle}`,
				text: `${siteTitle} can send email. Nothing needs doing.`,
			}),
		)
		if (!sentTo.length) throw new ValidationError('There was nobody to send it to')
		return { sentTo }
	}),
})
