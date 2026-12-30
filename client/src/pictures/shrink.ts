import { notifyNotLoaded } from '#/services/errors'
import { MAX_PICTURE_BYTES, MAX_PICTURE_SIZE_IN_WORDS } from '@sitefreq/shared/uploads'
import type { Refusal, ShrinkAnswer, ShrunkPicture } from './messages'
import { pictureSizeAt } from './pictureSize'

/** A file that can't be used, said in words for the person who chose it. */
export class PictureRefused extends Error {
	constructor(refusal: Refusal, file: File) {
		super(refusal === 'too-large' ? tooLarge(file) : unreadable(file))
		this.name = 'PictureRefused'
	}
}

const nameOf = (file: File) => file.name || 'This file'
const isSvg = ({ type }: File) => type === 'image/svg+xml'
const tooLarge = (file: File) =>
	isSvg(file)
		? `${nameOf(file)} is over ${MAX_PICTURE_SIZE_IN_WORDS}`
		: `${nameOf(file)} moves, so it can't be made smaller, and it's over ${MAX_PICTURE_SIZE_IN_WORDS}`
// An iPhone's own kind of photo, which only Safari opens.
const isHeic = ({ name, type }: File) => /^image\/hei[cf]/.test(type) || /\.hei[cf]$/i.test(name)
const unreadable = (file: File) =>
	isHeic(file)
		? `${nameOf(file)} is an iPhone's HEIC photo, which this browser can't open: choose a JPEG`
		: `${nameOf(file)} isn't a picture this browser can open`

/**
 * Makes a picture ready to send: the right way up, at most 2,000 pixels on its longer side, as
 * WebP, and holding nothing the camera added, such as where it was taken. A GIF stays as it is, to
 * keep its movement, and so does an SVG, which is sharp at any size. Stops when told, and then
 * throws the signal's reason.
 */
export function shrinkPicture(file: File, signal: AbortSignal): Promise<ShrunkPicture> {
	return isSvg(file) ? svgAsItIs(file, signal) : shrinkInWorker(file, signal)
}

// Measured on the page, as only an <img> opens an SVG: a worker has none.
async function svgAsItIs(file: File, signal: AbortSignal): Promise<ShrunkPicture> {
	if (file.size > MAX_PICTURE_BYTES) throw new PictureRefused('too-large', file)
	const address = URL.createObjectURL(file)
	const size = await pictureSizeAt(address).finally(() => URL.revokeObjectURL(address))
	signal.throwIfAborted()
	if (!size) throw new PictureRefused('unreadable', file)
	return { file, ...size }
}

function shrinkInWorker(file: File, signal: AbortSignal): Promise<ShrunkPicture> {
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
		// A worker that crashed sends an ErrorEvent. One whose file couldn't load sends a plain Event:
		// in a tab open from before a deploy, the file it names is gone, so it's code that couldn't load
		// and offers a refresh, as the app's own does (services/errors.ts).
		worker.addEventListener('error', (event) => {
			stop()
			if (event instanceof ErrorEvent)
				reject(new Error(`The shrinking worker stopped: ${event.message}`))
			else {
				const notLoaded = new Error("The shrinking worker's code couldn't load")
				notifyNotLoaded(notLoaded)
				reject(notLoaded)
			}
		})
		worker.postMessage(file)
	})
}
