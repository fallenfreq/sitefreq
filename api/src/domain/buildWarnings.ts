// What a build found, and the warnings it gives (T-206). A finding is one piece of one theme, what
// the build did with it, and why, made where it's found. Warnings are the findings grouped by theme,
// what was done and why, as the cause is what the author fixes: many settings using one unit the
// release hasn't are one line. Each names a few of its pieces, and for a part or made property how
// many rules read it, never those rules, and keeps its severity: after install nothing is refused, so
// an error then says what's broken on the site (T-320). Stored with the stylesheet and shown on every
// admin visit until the design changes, as only a build finds them; stored, a stop says why the build
// stopped.
import { z } from 'zod'
import { BUILD_STOP_KINDS } from './buildErrors.js'

const OUTCOMES = ['kept', 'deprecated', 'leftOut', 'neverWritten', 'advice'] as const
/** What the build did with a piece: kept it as stored though this release doesn't support it, kept
 * it with a deprecated name, left it out as it can't be written, or never wrote it as it would load
 * from elsewhere. Advice changes nothing in the stylesheet. */
export type Outcome = (typeof OUTCOMES)[number]

const SEVERITIES = ['error', 'warning'] as const
/** Whether a finding refuses an install: an error is broken or unsafe, a warning is tidiness. */
export type Severity = (typeof SEVERITIES)[number]

interface FindingBase {
	themeId: string
	/** The theme's name, as the warning says it. */
	theme: string
	/** The piece, in the author's words: "the token --sf-text-xl", "the rule for .sf-card". */
	piece: string
	outcome: Outcome
	/** Why, as the warning says it. */
	cause: string
	/** For a part or made property: how many rules read it. */
	readBy?: number
}
/** Its severity is said where it's found when its outcome leaves it open: a piece is kept, or
 * advice given, for a broken value as for an untidy one. */
export type Finding = FindingBase
	& (
		| { outcome: 'kept' | 'advice'; severity: Severity }
		| { outcome: 'deprecated' | 'leftOut' | 'neverWritten'; severity?: never }
	)

/** A finding's severity: what's left out or never written is lost, and a deprecated name works. */
export const severityOf = (finding: Finding): Severity =>
	finding.severity ?? (finding.outcome === 'deprecated' ? 'warning' : 'error')

// How many of a warning's pieces it names, how long any of its text is, and how much of them is
// stored: they share one database write with the token list, whatever the themes hold, and a
// statement holds at most 100 KB (whether a bound value counts towards that isn't documented, so
// the stylesheet beside them is stored in pieces). Past the last warning that fits, only how many
// more there were.
const EXAMPLES = 3
const LONGEST_TEXT = 300
const MOST_BYTES = 64_000
const capped = (text: string) =>
	text.length <= LONGEST_TEXT ? text : `${text.slice(0, LONGEST_TEXT - 1)}…`
// The bytes a value takes stored: its JSON, in UTF-8.
const bytesOf = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length
const text = z.string().max(LONGEST_TEXT)

/** A warning as it's stored with the stylesheet. */
export const storedWarning = z.object({
	themeId: text,
	theme: text,
	outcome: z.enum(OUTCOMES),
	severity: z.enum(SEVERITIES),
	cause: text,
	/** A few of its pieces, each with how many rules read it where that's said. */
	pieces: z.array(text).max(EXAMPLES),
	/** Its pieces beyond those named. */
	more: z.int().nonnegative(),
})
export type StoredWarning = z.infer<typeof storedWarning>

/** The warnings as they're stored: the first of them, and how many more there were. */
export const storedWarnings = z
	.object({ list: z.array(storedWarning), more: z.int().nonnegative() })
	.refine((warnings) => bytesOf(warnings) <= MOST_BYTES, {
		message: `The warnings are over ${MOST_BYTES / 1000} KB`,
	})
export type StoredWarnings = z.infer<typeof storedWarnings>
export const NO_WARNINGS: StoredWarnings = { list: [], more: 0 }

const readers = (count: number) => (count === 1 ? '1 rule reads it' : `${count} rules read it`)

/** The findings as warnings: one a theme, outcome, severity and cause, errors first, each kind in the
 * order first found, so the size limit cuts warnings before errors. */
export function warningsOf(findings: readonly Finding[]): StoredWarnings {
	const grouped = new Map<string, { first: Finding; pieces: string[] }>()
	for (const finding of findings) {
		const key = JSON.stringify([
			finding.themeId,
			finding.outcome,
			severityOf(finding),
			finding.cause,
		])
		const piece =
			finding.readBy === undefined
				? finding.piece
				: `${finding.piece} (${readers(finding.readBy)})`
		const group = grouped.get(key)
		if (group) group.pieces.push(piece)
		else grouped.set(key, { first: finding, pieces: [piece] })
	}
	const warnings = [...grouped.values()].sort(
		(a, b) =>
			Number(severityOf(a.first) === 'warning') - Number(severityOf(b.first) === 'warning'),
	)
	const list: StoredWarning[] = []
	// Counted with the most the count of those not stored could be, and a comma for each.
	let bytes = bytesOf({ list, more: warnings.length })
	for (const [index, { first, pieces }] of warnings.entries()) {
		const warning: StoredWarning = {
			themeId: capped(first.themeId),
			theme: capped(first.theme),
			outcome: first.outcome,
			severity: severityOf(first),
			cause: capped(first.cause),
			pieces: pieces.slice(0, EXAMPLES).map(capped),
			more: Math.max(0, pieces.length - EXAMPLES),
		}
		bytes += bytesOf(warning) + 1
		if (bytes > MOST_BYTES) return { list, more: warnings.length - index }
		list.push(warning)
	}
	return { list, more: 0 }
}

/** Why the build for a release stopped: its own stops (BuildStop), or a bug in Sitefreq. */
export const STOP_KINDS = [...BUILD_STOP_KINDS, 'bug'] as const

/** A stop as it's stored: the build's stamp, the design's version it was made at, why. */
export const storedStop = z.object({
	stamp: z.string().min(1),
	version: z.int().positive(),
	kind: z.enum(STOP_KINDS),
	why: z.string().max(2000),
})
export type StoredStop = z.infer<typeof storedStop>
