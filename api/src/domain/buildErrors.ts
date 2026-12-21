// The build's own errors (T-206). A theme's fault never stops a build: the builder throws
// BuildRefusal where it can't write a piece, and the pass catches it around that one piece, leaving
// the piece out with a warning. BuildStop is the build's only stop for a theme: the main theme's
// record can't be read, or the stylesheet is over what's stored. Anything else thrown is a bug in
// Sitefreq and runs out of the build, as a compiler stops on its own internal error rather than
// give output it can't vouch for. Neither is a DomainError: they never reach the API's edge.

/** The builder can't write a piece: why, as the warning says it. */
export class BuildRefusal extends Error {
	override readonly name = 'BuildRefusal'
}

/** Why a build stopped. */
export const BUILD_STOP_KINDS = ['mainThemeDamaged', 'tooLarge'] as const
export type StopKind = (typeof BUILD_STOP_KINDS)[number]

/** The build stopped: nothing is rebuilt, and visitors keep the stored stylesheet. */
export class BuildStop extends Error {
	override readonly name = 'BuildStop'
	constructor(
		readonly kind: StopKind,
		message: string,
	) {
		super(message)
	}
}
