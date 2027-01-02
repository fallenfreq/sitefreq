import type { Db } from '../db.js'
import { cloudflareHosting, type CloudflareConnection } from '../providers/cloudflareHosting.js'
import { hostingConnection } from './connection.js'

// The site's connection to its host, put together. The one place that names the provider
// (docs/hosting.md, "The site's key to its host"): another host changes the lines below.

export const hostingProvider = cloudflareHosting
export type HostingConnection = CloudflareConnection

/** The site's connection to its host, for a request. */
export const hostingOf = (db: Db, env: unknown) => hostingConnection(db, env, hostingProvider)

export { HostKeyUnusable, withHostKey, type HostingState, type KeyProblem } from './connection.js'
export { KeyRefused } from './provider.js'
