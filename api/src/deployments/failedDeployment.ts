import type { Db } from '../db.js'
import { readSiteData } from '../domain/siteData/siteData.js'
import { emailPeopleFor } from '../email/index.js'
import { errorForLogs } from '../errorForLogs.js'
import { markedFromDeployment } from '../logs/index.js'

// A deployment that failed (docs/hosting.md, "Failed deployments"): the platform's own kind of
// problem, whichever host reports it, written to the site's logs so the Logs page shows it among
// the problems, and emailed to whoever gets alerts. A host's way of learning of one calls
// reportFailedDeployment and nothing else.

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

/** Logs it, and emails it when it's the site's own (live or staging): a preview is a developer's work
 * under way. Never throws, as a host would report it again. */
export async function reportFailedDeployment(
	db: Db,
	env: unknown,
	failure: FailedDeployment,
): Promise<void> {
	const { to, branch, commit, commitMessage, logAddress } = failure
	// The text reads on its own in any provider's dashboard; the details are what the page reads.
	const summary = commitMessage?.split('\n')[0]
	const text = `A deployment to ${toWords[to]} failed${summary ? `: ${summary}` : ''} (${branch}, ${commit.slice(0, SHORT_COMMIT)})`
	console.error(text, {
		to,
		branch,
		commit,
		logAddress,
		// Last, so nothing before it can replace it.
		...markedFromDeployment,
	})
	if (to === 'preview') return
	try {
		const { siteTitle } = (await readSiteData(db)).platforms
		await emailPeopleFor(db, env, 'siteProblem', {
			subject: `${siteTitle}: a deployment to ${toWords[to]} failed`,
			text: `${text}\n\nIts log says where it stopped:\n${logAddress}\n`,
		})
	} catch (error) {
		console.error("A failed deployment couldn't be emailed:", errorForLogs(error))
	}
}
