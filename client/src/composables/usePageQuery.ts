import { useIsAdmin } from '#/composables/useIsAdmin'
import { useQuery, type QueryKey } from '@tanstack/vue-query'
import { computed, ref, type Ref } from 'vue'

/** One copy's read: its key, as it is now, and the read. */
interface PageCopyRead<T> {
	queryKey: () => QueryKey
	read: () => Promise<T>
}

/**
 * A read of a page, or pages, in two copies: the public's (`publicPageReads`) and an admin's own,
 * which also has unpublished pages. Sign-in can land after the public copy (a collection's are asked
 * together with it, a page's on its own), so the public copy shows until the admin's arrives; another
 * page's never does, nor an admin's once signed out.
 */
export const usePageQuery = <PublicCopy, AdminCopy>(
	reads: { public: PageCopyRead<PublicCopy>; admin: PageCopyRead<AdminCopy> },
	{ enabled = ref(true) }: { enabled?: Ref<boolean> } = {},
) => {
	const isAdmin = useIsAdmin()
	// Each copy is read only while it's the one wanted, but keeps up with what's stored: the public
	// copy can be stored just after sign-in lands.
	const copy = <T>({ queryKey, read }: PageCopyRead<T>, admin: boolean) =>
		useQuery({
			queryKey: computed(queryKey),
			queryFn: read,
			enabled: computed(() => enabled.value && isAdmin.value === admin),
		})
	const publicCopy = copy(reads.public, false)
	const adminCopy = copy(reads.admin, true)
	const wanted = computed(() => (isAdmin.value ? adminCopy : publicCopy))

	// A public copy that found nothing doesn't stand in: not published isn't not there. One that
	// did stays if the admin's read fails.
	const data = computed(() => {
		const standIn = publicCopy.data.value
		return isAdmin.value && adminCopy.data.value === undefined && standIn !== null
			? standIn
			: wanted.value.data.value
	})
	// As TanStack's own isLoadingError, for the copy shown: a read that failed with nothing to show.
	// A copy shown stays when a read again fails.
	return {
		data,
		isPending: computed(() => data.value === undefined && wanted.value.isPending.value),
		isLoadingError: computed(() => data.value === undefined && wanted.value.isError.value),
	}
}
