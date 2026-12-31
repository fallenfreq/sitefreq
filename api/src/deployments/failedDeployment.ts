import { markedFromDeployment } from '../logs/index.js'

// A deployment that failed (docs/hosting.md, "Failed deployments"): the platform's own kind of
// problem, whichever host reports it, written to the site's logs so the Logs page shows it among
// the problems. A host's way of learning of one calls reportFailedDeployment and nothing else.

/** A deployment that failed, as the platform keeps it. */
export interface FailedDeployment {
	/** Where it was going: a preview is any other branch's. */
	to: 'live' | 'staging' | 'preview'
	branch: string
	commit: string
	/** None when the host has none (a build retried by hand has an empty one). */
	commitMessage: string | null
	/** Where the host's log of it is read, which says where it stopped. */
	logAddress: string
}

const SHORT_COMMIT = 7
const toWords: Record<FailedDeployment['to'], string> = {
	live: 'live',
	staging: 'staging',
	preview: 'a preview',
}

export function reportFailedDeployment(failure: FailedDeployment): void {
	const { to, branch, commit, commitMessage, logAddress } = failure
	// The text reads on its own in any provider's dashboard; the details are what the page reads.
	const summary = commitMessage?.split('\n')[0]
	console.error(
		`A deployment to ${toWords[to]} failed${summary ? `: ${summary}` : ''} (${branch}, ${commit.slice(0, SHORT_COMMIT)})`,
		{
			to,
			branch,
			commit,
			logAddress,
			// Last, so nothing before it can replace it.
			...markedFromDeployment,
		},
	)
}
