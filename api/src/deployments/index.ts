import type { Db } from '../db.js'
import { cloudflareFailedDeployments } from '../providers/cloudflareDeployments.js'
import { reportFailedDeployment } from './failedDeployment.js'

// How the site learns of its deployments. The one place that names the host's way
// (docs/hosting.md, "Failed deployments"): another host changes the call below.

/** Takes the host's messages about the site's deployments, from the queue the server consumes. */
export async function takeDeploymentEvents(
	db: Db,
	env: unknown,
	messages: readonly { body: unknown }[],
): Promise<void> {
	for (const failure of cloudflareFailedDeployments(messages))
		await reportFailedDeployment(db, env, failure)
}

export { reportFailedDeployment, type FailedDeployment } from './failedDeployment.js'
