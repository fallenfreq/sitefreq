import { cloudflareLogs } from '../providers/cloudflareLogs.js'
import type { LogReader } from './reader.js'

// The site's logs, put together from its settings. The one place that names the provider
// (docs/hosting.md, "Logs"): another provider changes the line below.

/** The reader of the site's logs, or null when they aren't connected. */
export const logReader = (env: unknown): LogReader | null => cloudflareLogs(env)

export { LogsRefused } from './reader.js'
export { logRow, markedFromBrowser, markedFromDeployment, type LogRow } from './rows.js'
