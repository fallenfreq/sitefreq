import type { KeyProblem } from '@sitefreq/api/appRouter'

// Why the site's key to its host can't be used (docs/hosting.md, "The site's key to its host"), in
// the words every page says it with, and the way on: the Hosting page, unless a refused key is the
// hosting's settings', replaced there.

export type { KeyProblem }

/** Said of the key or the connection alone, so it reads the same wherever the key was needed. */
export function hostKeyWords(problem: KeyProblem): string {
	switch (problem.why) {
		case 'not-connected':
			return "The site isn't connected to its host. Connecting it is in the hosting guide."
		case 'none':
			return "The site's key to its host hasn't been added yet."
		case 'host-missing':
			return "The site's key to its host is set in the hosting's settings, and some of it is missing there."
		case 'refused':
			return `${problem.refusal}.${problem.setInHost ? " Replace it in the hosting's settings." : ''}`
	}
}

/** What a link to the Hosting page says, or null when the way on isn't there. */
export function hostKeyLink(problem: KeyProblem): string | null {
	switch (problem.why) {
		case 'not-connected':
			return null
		case 'none':
			return 'Add the key on the Hosting page'
		case 'host-missing':
			return "See what's missing on the Hosting page"
		case 'refused':
			return problem.setInHost ? null : 'Replace the key on the Hosting page'
	}
}
