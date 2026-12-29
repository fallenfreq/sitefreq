// A body made of text with streams in it (T-306): each stream goes where its marker is in the text,
// piped through as it comes, never read here. So a stored piece of any size costs a Worker next to
// no CPU, where reading it as text costs by its size. Workers' streams, so it runs in a Worker.

/** Keeps work going after the answer is sent (a Worker's `waitUntil`). */
type WaitUntil = (promise: Promise<unknown>) => void

/** A stream to put where its marker is. */
export interface StreamAt {
	/** Text found exactly once in the text, which the stream takes the place of. */
	marker: string
	body: ReadableStream<Uint8Array>
}

/** A fresh marker, which no text an author wrote holds. */
export const newMarker = () => `sf-stream-${crypto.randomUUID()}`

/** The text, each stream in place of its marker, as one stream. Piped one piece after another while
 * the answer is sent (`waitUntil`): a piece that fails, or a reader that leaves, ends it. */
export function textWithStreams(
	text: string,
	streams: readonly StreamAt[],
	waitUntil: WaitUntil,
): ReadableStream<Uint8Array> {
	const placed = streams
		.map((stream) => {
			const at = text.indexOf(stream.marker)
			if (at === -1 || text.includes(stream.marker, at + 1))
				throw new Error('A stream must have its marker exactly once in the text')
			return { ...stream, at }
		})
		.sort((a, b) => a.at - b.at)
	const pieces: (string | ReadableStream<Uint8Array>)[] = []
	let from = 0
	for (const { marker, body, at } of placed) {
		pieces.push(text.slice(from, at), body)
		from = at + marker.length
	}
	pieces.push(text.slice(from))
	const { readable, writable } = new IdentityTransformStream()
	waitUntil(
		(async () => {
			try {
				for (const piece of pieces) {
					const source = typeof piece === 'string' ? new Response(piece).body : piece
					// pipeTo aborts the writable when its source fails, and cancels its source when the
					// reader leaves.
					if (source) await source.pipeTo(writable, { preventClose: true })
				}
				await writable.close()
			} catch {
				// Ended by a piece's failure or the reader leaving (a visitor moving on), which pipeTo
				// has passed on: nothing to log.
			}
		})(),
	)
	return readable
}
