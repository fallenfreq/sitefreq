import { cloudflareDeploymentEvents } from '../providers/cloudflareDeployments.js'

// How the site learns of its deployments. The one place that names the host's way
// (docs/hosting.md, "Failed deployments"): another host changes the line below.

/** Takes the host's messages about the site's deployments, from the queue the server consumes. */
export const deploymentEvents: (messages: readonly { body: unknown }[]) => void =
	cloudflareDeploymentEvents

export { reportFailedDeployment, type FailedDeployment } from './failedDeployment.js'
