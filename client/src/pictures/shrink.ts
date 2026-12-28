import type { Refusal, ShrinkAnswer, ShrunkPicture } from './messages'

/** A file that can't be used, said in words for the person who chose it. */
export class PictureRefused extends Error {
	constructor(refusal: Refusal, file: File) {
		super(refusal === 'too-large' ? tooLarge(file) : unreadable(file))
		this.name = 'PictureRefused'
	}
}

const nameOf = (file: File) => file.name || 'This file'
const tooLarge = (file: File) =>
	`${nameOf(file)} moves, so it can't be made smaller, and it's over 5 MB`
// An iPhone's own kind of photo, which only Safari opens.
const isHeic = ({ name, type }: File) => /^image\/hei[cf]/.test(type) || /\.hei[cf]$/i.test(name)
const unreadable = (file: File) =>
	isHeic(file)
		? `${nameOf(file)} is an iPhone's HEIC photo, which this browser can't open: choose a JPEG`
		: `${nameOf(file)} isn't a picture this browser can open`

/**
 * Makes a picture ready to send: the right way up, at most 2,000 pixels on its longer side, as
 * WebP, and holding nothing the camera added, such as where it was taken. A GIF stays as it is, to
 * keep its movement. Stops when told, and then throws the signal's reason.
 */
export function shrinkPicture(file: File, signal: AbortSignal): Promise<ShrunkPicture> {
	return new Promise((resolve, reject) => {
		signal.throwIfAborted()
		const worker = new Worker(new URL('./shrinker.ts', import.meta.url), { type: 'module' })
		const stop = () => {
			worker.terminate()
			signal.removeEventListener('abort', onAbort)
		}
		const onAbort = () => {
			stop()
			reject(signal.reason)
		}
		signal.addEventListener('abort', onAbort)
		worker.addEventListener('message', ({ data }: MessageEvent<ShrinkAnswer>) => {
			stop()
			if ('picture' in data) resolve(data.picture)
			else if ('refused' in data) reject(new PictureRefused(data.refused, file))
			else reject(new Error(`Shrinking a picture failed: ${data.failed}`))
		})
		worker.addEventListener('error', (event) => {
			stop()
			reject(new Error(`The shrinking worker didn't run: ${event.message}`))
		})
		worker.postMessage(file)
	})
}
