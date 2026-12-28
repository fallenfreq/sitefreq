// The shrinking worker (shrink.ts starts it): makes a picture small enough to send and quick to
// load, off the page's own thread, as encoding takes most of a second. The browser reads it and
// Google's WebP encoder writes it, as Safari has none. What it answers is always written afresh, so
// what a camera hides in a photo, where it was taken among it, is never sent.
import encodeWebp from '@jsquash/webp/encode'
import { MAX_PICTURE_BYTES } from '@sitefreq/shared/uploads'
import type { ShrinkAnswer } from './messages'

// Wide enough for a picture across a large screen.
const LONGEST_SIDE = 2000
const QUALITY = 80

const sizeWithin = (width: number, height: number) => {
	const scale = Math.min(1, LONGEST_SIDE / Math.max(width, height))
	return {
		width: Math.max(1, Math.round(width * scale)),
		height: Math.max(1, Math.round(height * scale)),
	}
}

async function shrink(file: File): Promise<ShrinkAnswer> {
	// Turned the right way up, as the camera says.
	const bitmap = await createImageBitmap(file).catch(() => null)
	if (!bitmap) return { refused: 'unreadable' }
	// Drawn, a GIF would keep one frame of its movement: it's sent as it is.
	if (file.type === 'image/gif') {
		const { width, height } = bitmap
		return file.size > MAX_PICTURE_BYTES
			? { refused: 'too-large' }
			: { picture: { file, width, height } }
	}
	const { width, height } = sizeWithin(bitmap.width, bitmap.height)
	const context = new OffscreenCanvas(width, height).getContext('2d')
	if (!context) return { failed: 'No canvas to draw the picture on' }
	context.imageSmoothingQuality = 'high'
	context.drawImage(bitmap, 0, 0, width, height)
	bitmap.close()
	const pixels = context.getImageData(0, 0, width, height)
	const written = [await encodeWebp(pixels, { quality: QUALITY })]
	// A drawing or a screenshot, which a PNG mostly is, is often smaller with nothing lost.
	if (file.type === 'image/png') written.push(await encodeWebp(pixels, { lossless: 1 }))
	const smallest = written.reduce((a, b) => (b.byteLength < a.byteLength ? b : a))
	return { picture: { file: new Blob([smallest], { type: 'image/webp' }), width, height } }
}

addEventListener('message', ({ data }: MessageEvent<File>) => {
	void shrink(data)
		.catch((error: unknown): ShrinkAnswer => ({ failed: String(error) }))
		.then((answer) => postMessage(answer))
})
