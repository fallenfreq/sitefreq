// What a theme's children and pages rely on in a release (T-204): its class, its parts and the
// properties it makes. A change to it is a major or a minor of the theme's version; any other
// change to the file is a patch.
//
// Plain code, so an admin's browser runs it too.
import { z } from 'zod'
import { byCodeUnit } from './codeUnits.js'
import type { Bump } from './releaseRecord.js'
import type { ThemePieces } from './themePieces.js'

export const themeInterface = z.strictObject({
	class: z.string().optional(),
	parts: z.record(
		z.string(),
		z.strictObject({
			type: z.string(),
			passesDown: z.boolean(),
			// A formula part, which no rule sets, rather than one with a default or none.
			workedOut: z.boolean(),
		}),
	),
	madeProperties: z.array(z.string()).readonly(),
})
export type ThemeInterface = z.infer<typeof themeInterface>

/** A release's interface, from its pieces; parts and made properties by name. */
export function themeInterfaceOf({ record, parts, madeProperties }: ThemePieces): ThemeInterface {
	return {
		...(record.class === null ? {} : { class: record.class }),
		parts: Object.fromEntries(
			parts
				.toSorted((a, b) => byCodeUnit(a.name, b.name))
				.map(({ name, type, passesDown, workedOut }) => [
					name,
					{ type, passesDown, workedOut },
				]),
		),
		madeProperties: madeProperties.map(({ property }) => property).sort(byCodeUnit),
	}
}

/** What a change from one interface to another is: a major when anything relied on goes or changes
 * (a rename is a removal and an addition), a minor when something is added, or neither. */
export function interfaceChange(
	was: ThemeInterface,
	is: ThemeInterface,
): 'major' | 'minor' | 'neither' {
	const partChanged = Object.entries(was.parts).some(([name, part]) => {
		const now = Object.hasOwn(is.parts, name) ? is.parts[name] : undefined
		return (
			now === undefined
			|| now.type !== part.type
			|| now.passesDown !== part.passesDown
			|| now.workedOut !== part.workedOut
		)
	})
	const madeGone = was.madeProperties.some((property) => !is.madeProperties.includes(property))
	if (was.class !== is.class || partChanged || madeGone) return 'major'
	const partAdded = Object.keys(is.parts).some((name) => !Object.hasOwn(was.parts, name))
	const madeAdded = is.madeProperties.some((property) => !was.madeProperties.includes(property))
	return partAdded || madeAdded ? 'minor' : 'neither'
}

interface Compared {
	fileHash: string
	interface: ThemeInterface
}

/** How far a release's version rises from the one before (T-204): its interface's change, else a
 * patch when only the file hash differs, none when it's the same. */
export function releaseLevel(before: Compared, after: Compared): Bump | 'none' {
	const change = interfaceChange(before.interface, after.interface)
	if (change !== 'neither') return change
	return before.fileHash === after.fileHash ? 'none' : 'patch'
}
