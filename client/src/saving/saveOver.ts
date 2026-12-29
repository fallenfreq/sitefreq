import { showConfirm } from '#/services/promptModal'
import { TRPCClientError } from '@trpc/client'

/**
 * What the server takes a save by (its `domain/saveOrder.ts`): a key made as the thing opens, the
 * version the server last confirmed (0 before a new one's first save), and the last one sent. The key
 * is the opened thing's, not each save's: a save sent again after more typing is a new save and must
 * still be taken.
 */
export interface SaveKey {
	savedFrom: string
	version: number
	sentVersion: number
}

/** A key for something opened at this version, just read from the server: from a copy kept since
 * before, its save would ask about saving over this person's own. */
export const newSaveKey = (version: number): SaveKey => ({
	savedFrom: crypto.randomUUID(),
	version,
	sentVersion: 0,
})

/** The version a save makes: above the one it's made from and every one sent, so a save sent again
 * after one with no answer is taken, and that one arriving late isn't. */
export function nextVersion(key: SaveKey, madeFrom: number): number {
	key.sentVersion = Math.max(madeFrom, key.sentVersion) + 1
	return key.sentVersion
}

/** How a kind of thing is saved, whose saves the server takes in order. */
export interface OrderedSave {
	/** Sends it. The server refuses with CONFLICT one made from an older version than it has. */
	send: (order: {
		version: number
		newVersion: number
		savedFrom: string
	}) => Promise<{ version: number }>
	/** The version the server has now (0 for one never saved), or null if it's gone. */
	versionNow: () => Promise<number | null>
	/** What's asked when somebody else has saved it since, answered Save over it or Cancel. */
	question: string
}

const savedElsewhere = (error: unknown) =>
	error instanceof TRPCClientError && error.data?.code === 'CONFLICT'

/**
 * Saves something opened earlier. Refused as it was saved elsewhere since, it asks whether to save
 * over that: from the version now, read first, so a save in between is refused too, and asked about
 * again. Any other failure is thrown. One at a time: a second question on screen would answer the
 * first as Cancel.
 * @returns `saved`; `not-over` if the answer was Cancel; `gone` if it isn't there any more.
 */
export async function saveOver(
	key: SaveKey,
	{ send, versionNow, question }: OrderedSave,
): Promise<'saved' | 'not-over' | 'gone'> {
	let madeFrom = key.version
	for (;;) {
		try {
			const saved = await send({
				version: madeFrom,
				newVersion: nextVersion(key, madeFrom),
				savedFrom: key.savedFrom,
			})
			key.version = saved.version
			return 'saved'
		} catch (error) {
			if (!savedElsewhere(error)) throw error
		}
		if (!(await showConfirm(question, { okText: 'Save over it' }))) return 'not-over'
		const now = await versionNow()
		if (now === null) return 'gone'
		madeFrom = now
	}
}
