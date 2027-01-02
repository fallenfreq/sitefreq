import { errorMessage, logProblem } from '#/services/errors'
import { trpc } from '#/trpc'
import type { ShrunkPicture } from './messages'
import { onFormSent } from './sendForm'
import { PictureRefused, shrinkPicture } from './shrink'

/** Sends a picture to be kept (shrink.ts makes it ready). Fails as any call to the server does. */
export function sendPicture(
	{ file, width, height }: ShrunkPicture,
	{
		name,
		description = '',
		signal,
		onSent,
	}: {
		name: string
		description?: string
		signal?: AbortSignal
		onSent?: (sent: number) => void
	},
) {
	const form = new FormData()
	form.set('file', file)
	form.set('name', name)
	form.set('description', description)
	form.set('width', String(width))
	form.set('height', String(height))
	if (onSent) onFormSent(form, onSent)
	return trpc.adminPictures.add.mutate(form, { ...(signal && { signal }) })
}

/** Makes a file ready and sends it to be kept, by its file's name: a picture added from the device, one at a
 * time. */
export async function addPictureFile(
	file: File,
	{ signal, onSent }: { signal: AbortSignal; onSent?: (sent: number) => void },
) {
	const shrunk = await shrinkPicture(file, signal)
	return sendPicture(shrunk, { name: file.name || 'picture', signal, ...(onSent && { onSent }) })
}

/** Why a file wasn't added, in words naming it: its own refusal, or the server's words, which are logged. */
export function whyNotAdded(error: unknown, file: File): string {
	if (error instanceof PictureRefused) return error.message
	logProblem(error)
	return `${file.name}: ${errorMessage(error)}`
}
