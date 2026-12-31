import { TRPCError } from '@trpc/server'
import { createSelectSchema } from 'drizzle-orm/zod'
import { z } from 'zod'
import { adminProcedure, router } from '../../config/trpc.js'
import { ValidationError } from '../../domain/errors.js'
import { readSiteData } from '../../domain/siteData/siteData.js'
import {
	changeEmailSettings,
	changeMailAccount,
	emailKinds,
	emailPeopleFor,
	EmailRefused,
	peopleFor,
	readEmailSettings,
	savedPassword,
	savePeople,
	senderFor,
	turnOnWith,
} from '../../email/index.js'
import { errorForLogs } from '../../errorForLogs.js'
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

/** More than a site's alerts have use for, and what one email may be sent to. */
const MAX_PEOPLE = 20

// Why an email couldn't be sent goes to the page in words, and what the server said to the logs.
async function refusedToPage<T>(work: Promise<T>): Promise<T> {
	try {
		return await work
	} catch (error) {
		if (!(error instanceof EmailRefused)) throw error
		console.warn('Email refused:', errorForLogs(error.cause))
		throw new TRPCError({ code: 'PRECONDITION_FAILED', message: error.message })
	}
}

export const adminEmailRouter = router({
	get: adminProcedure.query(async ({ ctx }) => {
		const [settings, people] = await Promise.all([
			readEmailSettings(ctx.db),
			peopleFor(ctx.db, 'siteProblem'),
		])
		return {
			settings,
			// What it's set up with, unless changed.
			startsFrom: (await readSiteData(ctx.db)).platforms.siteTitle,
			people: { siteProblem: people },
		}
	}),

	// The account signs in before it's saved, so what's saved works.
	setUp: adminProcedure
		.input(z.object({ ...mailAccount.shape, password, ...from.shape }))
		.mutation(async ({ ctx, input: { fromName, fromAddress, ...account } }) => {
			await refusedToPage(senderFor(account).check())
			await turnOnWith(ctx.db, ctx.env, account, { fromName, fromAddress })
			// Alerts start with whoever set it up.
			if (ctx.user.email !== null && !(await peopleFor(ctx.db, 'siteProblem')).length)
				await savePeople(ctx.db, 'siteProblem', [ctx.user.email])
		}),

	// No password keeps the one saved.
	changeMailAccount: adminProcedure
		.input(z.object({ ...mailAccount.shape, password: password.nullable() }))
		.mutation(async ({ ctx, input }) => {
			const account = {
				...input,
				password:
					input.password ?? (await refusedToPage(savedPassword(ctx.db, ctx.env, input))),
			}
			await refusedToPage(senderFor(account).check())
			await changeMailAccount(ctx.db, ctx.env, account)
		}),

	saveFrom: adminProcedure
		.input(from)
		.mutation(({ ctx, input }) => changeEmailSettings(ctx.db, input)),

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
		.mutation(({ ctx, input: { kind, addresses } }) => savePeople(ctx.db, kind, addresses)),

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
