import { errorMessage, logProblem } from '#/services/errors'
import type { StoredStop } from '@sitefreq/api/buildWarnings'
import type { BuiltStylesheet, StylesheetBuildInput } from '@sitefreq/api/stylesheetBuilder'

/** What building came to: the stylesheet, or why it stopped, in words for an admin. */
export type StylesheetBuild =
	{ built: BuiltStylesheet } | { stop: Pick<StoredStop, 'kind' | 'why'> }

/** Builds a stylesheet in this page. The builder is a file of its own, loaded here, so visitors never
 * download it. A build that stops is an answer, a bug in Sitefreq too. */
export async function buildInPage(input: StylesheetBuildInput): Promise<StylesheetBuild> {
	const { BuildStop, buildStylesheet } = await import('@sitefreq/api/stylesheetBuilder')
	try {
		return { built: buildStylesheet(input) }
	} catch (error) {
		if (error instanceof BuildStop) return { stop: { kind: error.kind, why: error.message } }
		logProblem(error, 'A bug in Sitefreq stopped the stylesheet build')
		const why = `A bug in Sitefreq stopped it (${errorMessage(error).slice(0, 1500)}): please report it`
		return { stop: { kind: 'bug', why } }
	}
}
