// A build warning as the message an admin reads. A file of its own, with no zod: the app's start-up code,
// which every visitor loads, imports it, and the stored warnings' schemas (buildWarnings.ts) would
// bring zod with them.
import type { Outcome, StoredWarning } from './buildWarnings.js'

const DONE: Record<Outcome, string> = {
	kept: 'kept as stored',
	deprecated: 'kept, deprecated',
	leftOut: 'left out',
	neverWritten: 'never written',
	advice: 'advice',
}

/** The message an admin reads for a build warning: "Trial, the token --sf-text-xl: left out. This release…". */
export function buildWarningMessage({
	theme,
	outcome,
	cause,
	pieces,
	more,
}: StoredWarning): string {
	const named = `${pieces.join(', ')}${more > 0 ? ` and ${more} more` : ''}`
	return `${theme}, ${named}: ${DONE[outcome]}. ${cause}`
}
