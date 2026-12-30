// Which kind of failure an error is (docs/errors.md): a refusal or a bug on the server comes as a
// call's error with the server's answer, no answer as one without; anything else is a bug in the
// browser. Apart from services/errors.ts, which words and shows them, so the drawing realm sorts its
// own errors by the same rules.
import { NoAnswerError } from '#/services/publishedPageRead'
import { TRPCClientError } from '@trpc/client'

// A call the server didn't answer: no answer from tRPC at all, or one from before it
// (api/src/server/calls.ts); or a read that isn't a call (publishedPageRead.ts, pageStylesheet.ts).
export function noAnswer(error: unknown): boolean {
	return (error instanceof TRPCClientError && !error.data) || error instanceof NoAnswerError
}

// A call whose connection dropped, which fetch reports as a TypeError: one kind of noAnswer, the
// time limit (trpc.ts) another.
export function connectionDropped(error: unknown): boolean {
	return (
		(error instanceof TRPCClientError || error instanceof NoAnswerError)
		&& error.cause instanceof TypeError
	)
}

/** A bug in the browser: not a call the server refused, failed or didn't answer, which the person is
 * told or the server's log already holds. The kind reported for the site's logs (problemReports/). */
export const isBrowserBug = (error: unknown): boolean =>
	!(error instanceof TRPCClientError) && !(error instanceof NoAnswerError)
