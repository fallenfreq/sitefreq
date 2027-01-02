import type { KeyProblem } from '@sitefreq/api/appRouter'

// Why the site's key to its host can't be used (docs/hosting.md, "The site's key to its host"), in
// the words every page says it with, and the way on: the Hosting page, unless a refused key is the
// hosting's settings', replaced there.

export type { KeyProblem }

/** `used` says what the key is used for, as "The site's logs are read". */
export function hostKeyWords(problem: KeyProblem, used = 'This is done'): string {
	switch (problem.why) {
		case 'not-connected':
			return `${used} with its key to its host, and the site isn't connected to its host. Connecting the site is in the hosting guide.`
		case 'none':
			return `${used} with its key to its host, which hasn't been added yet.`
		case 'host-missing':
			return `${used} with its key to its host, set in the hosting's settings, and some of it is missing there.`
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
