// Sends a call's form (a picture) and says how much has gone, which `fetch` can't: tRPC's link for
// forms uses it in fetch's place (trpc.ts).

/** Who's told how much of a form has been sent, from 0 to 1. */
const listeners = new WeakMap<FormData, (sent: number) => void>()

export function onFormSent(form: FormData, listener: (sent: number) => void) {
	listeners.set(form, listener)
}

// A form can be large and a phone's connection slow, so there's no limit on the whole: only on how
// long nothing moves.
const STALLED_AFTER = 30_000

/** Fetch, for a form. Fails as fetch does when the connection drops, or when nothing moves. */
export const sendForm = (url: string, form: FormData, signal: AbortSignal | null | undefined) =>
	new Promise<Response>((resolve, reject) => {
		const request = new XMLHttpRequest()
		let stalled: ReturnType<typeof setTimeout> | undefined
		const moved = () => {
			clearTimeout(stalled)
			stalled = setTimeout(() => request.abort(), STALLED_AFTER)
		}
		const stop = () => request.abort()
		request.open('POST', url)
		request.responseType = 'blob'
		request.upload.addEventListener('progress', ({ loaded, total }) => {
			moved()
			if (total > 0) listeners.get(form)?.(loaded / total)
		})
		request.addEventListener('progress', moved)
		request.addEventListener('load', () =>
			resolve(
				new Response(request.response, {
					status: request.status,
					headers: {
						'Content-Type': request.getResponseHeader('Content-Type') ?? '',
					},
				}),
			),
		)
		request.addEventListener('error', () => reject(new TypeError('The connection dropped')))
		request.addEventListener('abort', () =>
			reject(new DOMException('The form stopped being sent', 'AbortError')),
		)
		request.addEventListener('loadend', () => {
			clearTimeout(stalled)
			signal?.removeEventListener('abort', stop)
		})
		if (signal?.aborted) return reject(new DOMException('Stopped', 'AbortError'))
		signal?.addEventListener('abort', stop)
		moved()
		request.send(form)
	})
