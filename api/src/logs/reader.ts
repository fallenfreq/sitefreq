// The least a provider of the site's logs gives (docs/hosting.md, "Logs"): its recent entries,
// newest first, a page at a time. Another provider is one more reader, put together in index.ts.

export type LogLevel = 'error' | 'warning' | 'info'

/** One entry of the site's logs, as its provider kept it. */
export interface LogEntry {
	/** When, in milliseconds since 1970. */
	time: number
	level: LogLevel
	/** The text logged, as the provider keeps it. */
	message: string
	/** The fields logged with it; none is an empty object. */
	details: Readonly<Record<string, unknown>>
	/** The address of the request it was logged in, if it was. */
	requestAddress: string | null
}

export interface LogPage {
	entries: LogEntry[]
	/** Where the next, older page starts: the reader's own, read only by it; null at the last. */
	older: string | null
}

export interface LogReader {
	read: (asked: {
		problemsOnly: boolean
		count: number
		older: string | null
	}) => Promise<LogPage>
}

/** The provider refused the site's key to its logs: the message says so in words. */
export class LogsRefused extends Error {
	override name = 'LogsRefused'
}
