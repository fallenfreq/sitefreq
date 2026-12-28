import { trpc } from '#/trpc'
import type { ShrunkPicture } from './messages'
import { onFormSent } from './sendForm'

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
