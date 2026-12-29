import { drawingStorage } from '../config/envs.js'
import type { Context } from '../config/trpc.js'
import type { DrawingKeeping } from '../domain/drawings.js'

/** The site's drawing storage, with the request's waitUntil to delete old copies after the answer;
 * none on a site that has none (T-306). */
export function drawingKeeping(
	ctx: Pick<Context, 'env' | 'waitUntil'>,
): DrawingKeeping | undefined {
	const storage = drawingStorage(ctx.env)
	return storage && { storage, waitUntil: ctx.waitUntil }
}
