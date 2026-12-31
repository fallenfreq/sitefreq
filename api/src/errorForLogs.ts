import { TRPCError } from '@trpc/server'
import { databaseError } from './db.js'

// What the server logs for a thrown value. Cloudflare's Workers Logs keep only an Error's location
// lines, not its name and message (measured, T-337), so an Error is logged as its stack, which
// begins "Name: message". tRPC's wrapper copies a failed query's message and stack, values and
// all, so a failed query is logged as the database put it (db.ts). Anything else as it is.
export const errorForLogs = (thrown: unknown): unknown => {
	const error = databaseError(thrown instanceof TRPCError && thrown.cause ? thrown.cause : thrown)
	return error instanceof Error ? (error.stack ?? `${error.name}: ${error.message}`) : error
}
