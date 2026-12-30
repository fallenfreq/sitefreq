// A problem a browser met, sent to the site's server for its logs (T-301): what the browser and
// the server agree on. Only a bug in the browser is sent (docs/errors.md, "Reports of browser
// problems").
import { SERVER_WORDS } from './appRoutes.ts'

/** Where the browser sends a report, which the platform's server answers. */
export const PROBLEM_REPORTS_PATH = `/${SERVER_WORDS.problemReports}`

/** What a browser says of a problem. The server adds who's signed in, the browser and the
 * platform's version, which a report can't be trusted to say. */
export interface ProblemReport {
	/** Which problem, in the words the console shows for it. */
	problem: string
	/** The error's own message. */
	message: string
	/** Where in the code it happened. */
	stack: string
	/** The page's address. */
	address: string
	/** The build the page was loaded from: an older one is a tab open since a release. */
	buildStamp: string
}

/** The most bytes a report may be, as JSON: the browser cuts its longest fields to fit, and the server
 * refuses more by its stated length, before reading it. */
export const MAX_PROBLEM_REPORT_BYTES = 8_000
