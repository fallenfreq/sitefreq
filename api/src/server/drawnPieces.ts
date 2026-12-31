// A current drawing's stored pieces, asked of the site's drawing storage last, once everything else
// says the drawing is current (T-306).
import type { FrameVersion } from '../domain/pageFrames.js'
import { errorForLogs } from '../errorForLogs.js'
import type { DrawnPage } from './pageDocument/document.js'

/** A current drawing to answer with, as D1 has it. */
export interface CurrentDrawing {
	frame: string
	partKey: string
	/** The data it was drawn from, as superjson text, and the key of a stored piece of it, which goes
	 * where its marker is (a page's content). */
	pageData: { text: string; stored?: { key: string; marker: string } }
	siteDataFingerprint: string
	/** The page frame it was drawn in, or none. */
	drawnIn: FrameVersion | null
	/** Whether that's the default's place: the page chose none. */
	inDefaultFrame: boolean
}

/** The drawing with its stored pieces, or none: where the storage hasn't one (a copy written moments
 * ago, which Workers KV shows everywhere within about a minute), or fails (its reads for the day
 * used up), or there's no storage, the page is answered undrawn, as when it has no drawing. */
export async function withStoredPieces(
	storage: KVNamespace | undefined,
	drawing: CurrentDrawing,
): Promise<DrawnPage | null> {
	if (!storage) return null
	const { stored } = drawing.pageData
	const asked = await Promise.allSettled(
		[drawing.partKey, ...(stored ? [stored.key] : [])].map((key) =>
			storage.get(key, { type: 'stream' }),
		),
	)
	const [part, content] = asked.map((got) => (got.status === 'fulfilled' ? got.value : null))
	if (!part || (stored && !content)) {
		for (const got of asked)
			if (got.status === 'rejected')
				console.error(
					"A drawing's stored pieces couldn't be read:",
					errorForLogs(got.reason),
				)
		return null
	}
	return {
		frame: drawing.frame,
		part,
		pageData: {
			text: drawing.pageData.text,
			...(stored && content ? { stream: { marker: stored.marker, body: content } } : {}),
		},
	}
}
