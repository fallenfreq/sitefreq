import { and, eq, notInArray } from 'drizzle-orm'
import type { Db } from '../db.js'
import { emailPeople } from '../schemas/email.js'

// Who gets the emails about the site itself. What sends one says its kind, never an address, so each
// kind can go to people of its own.

/** Something wrong with the site, such as an update that failed. */
export const emailKinds = ['siteProblem'] as const
export type EmailKind = (typeof emailKinds)[number]

export async function peopleFor(db: Db, kind: EmailKind): Promise<string[]> {
	const rows = await db
		.select({ address: emailPeople.address })
		.from(emailPeople)
		.where(eq(emailPeople.kind, kind))
		.orderBy(emailPeople.address)
	return rows.map(({ address }) => address)
}

const add = (db: Db, kind: EmailKind, addresses: string[]) =>
	db
		.insert(emailPeople)
		.values(addresses.map((address) => ({ kind, address })))
		.onConflictDoNothing()

/** Makes these the people who get a kind of email, at least one. */
export async function savePeople(db: Db, kind: EmailKind, addresses: string[]): Promise<void> {
	await db.batch([
		db
			.delete(emailPeople)
			.where(and(eq(emailPeople.kind, kind), notInArray(emailPeople.address, addresses))),
		add(db, kind, addresses),
	])
}
