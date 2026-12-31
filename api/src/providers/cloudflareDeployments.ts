import { z } from 'zod'
import { type FailedDeployment, reportFailedDeployment } from '../deployments/failedDeployment.js'

// The only code that knows Cloudflare's build events (docs/hosting.md, "Failed deployments"):
// Workers Builds' failed builds, sent by an event subscription to a queue the site's Worker consumes.
// Its fields as the build events Somefreq's queue had (2026-12-31); Cloudflare documents a failed
// build's as the same.

const FAILED = 'cf.workersBuilds.worker.build.failed'

// Live is built from main, staging from Renovate's branch (docs/sites.md, "A staging copy"); any
// other branch's build is a preview.
const branchTo = new Map<string, FailedDeployment['to']>([
	['main', 'live'],
	['renovate/sitefreq', 'staging'],
])

const failedBuild = z.object({
	type: z.literal(FAILED),
	source: z.object({ workerName: z.string() }),
	metadata: z.object({ accountId: z.string() }),
	payload: z.object({
		buildUuid: z.string(),
		buildTriggerMetadata: z.object({
			branch: z.string(),
			commitHash: z.string(),
			// Empty for a build retried by hand.
			commitMessage: z.string(),
		}),
	}),
})
const anyEvent = z.object({ type: z.string() })

/** Reports each failed build; nothing here throws, so the batch is taken. */
export function cloudflareDeploymentEvents(messages: readonly { body: unknown }[]): void {
	for (const { body } of messages) {
		const event = failedBuild.safeParse(body)
		if (!event.success) {
			// Taken off the queue all the same: trying again can't make it readable.
			console.warn("A message about the site's deployments couldn't be read:", {
				type: anyEvent.safeParse(body).data?.type ?? null,
			})
			continue
		}
		const { source, metadata, payload } = event.data
		const { branch, commitHash, commitMessage } = payload.buildTriggerMetadata
		reportFailedDeployment({
			to: branchTo.get(branch) ?? 'preview',
			branch,
			commit: commitHash,
			commitMessage: commitMessage || null,
			// The build's page in Cloudflare's dashboard, with its log.
			logAddress: `https://dash.cloudflare.com/${metadata.accountId}/workers/services/view/${source.workerName}/production/builds/${payload.buildUuid}`,
		})
	}
}
