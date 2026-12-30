import { useReloadingMutation } from '#/composables/useReloadingMutation'
import { showConfirm, showPrompt } from '#/services/promptModal'
import { slugCase } from '@sitefreq/shared/slug'
import { useQueryClient } from '@tanstack/vue-query'

type Save<T> = (input: T) => Promise<unknown>

/** The slug prompt of a list of pages: a published page's old address leads to it (T-309). */
export const oldAddressSlugMessage = (current: string) =>
	`New slug for "${current}"\nIf the page is published, its old address will lead here.`

export function useListItemActions(options: {
	queryKey: string[]
	rename: Save<{ id: number; name: string }>
	changeSlug: Save<{ id: number; slug: string }>
	publish: Save<{ id: number; published: boolean }>
	delete: Save<number>
	renameMessage?: (current: string) => string
	slugMessage?: (current: string) => string
	deleteMessage?: (id: number, name: string) => string
}) {
	const queryClient = useQueryClient()

	const renameMsg = options.renameMessage ?? ((n) => `New name for "${n}"`)
	const slugMsg =
		options.slugMessage
		?? ((s) => `New slug for "${s}"\n⚠ Changing this breaks existing links.`)
	const deleteMsg = options.deleteMessage ?? ((_id, name) => `Delete "${name}"?`)

	const invalidate = () => queryClient.invalidateQueries({ queryKey: options.queryKey })

	const rename = useReloadingMutation(options.queryKey, options.rename)
	const changeSlug = useReloadingMutation(options.queryKey, options.changeSlug)
	const publish = useReloadingMutation(options.queryKey, options.publish)
	const remove = useReloadingMutation(options.queryKey, options.delete)

	const onRename = async (id: number, currentName: string) => {
		const name = await showPrompt(renameMsg(currentName))
		if (name) rename.mutate({ id, name })
	}

	const onChangeSlug = async (id: number, currentSlug: string) => {
		const slug = await showPrompt(slugMsg(currentSlug), slugCase)
		// What a slug may be is the server's to say: one it refuses says why.
		if (slug) changeSlug.mutate({ id, slug })
	}

	const onPublish = (id: number, published: boolean) => publish.mutate({ id, published })

	const onDelete = async (id: number, name: string) => {
		const ok = await showConfirm(deleteMsg(id, name), { okText: 'Delete' })
		if (ok) remove.mutate(id)
	}

	return { invalidate, onRename, onChangeSlug, onPublish, onDelete }
}
