import type { HostingConnection } from '../hosting/index.js'
import { cloudflareLogs } from '../providers/cloudflareLogs.js'
import type { LogReader } from './reader.js'

// The site's logs, read with its connection to its host. The one place that names the provider
// (docs/hosting.md, "Logs"): another provider changes the line below.

/** The reader of the site's logs. */
export const logReader = (connection: HostingConnection): LogReader => cloudflareLogs(connection)

export { LogsRefused } from './reader.js'
export { logRow, markedFromBrowser, markedFromDeployment, type LogRow } from './rows.js'
