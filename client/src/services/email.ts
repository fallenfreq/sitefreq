import { useReloadingMutation } from '#/composables/useReloadingMutation'
import { trpc } from '#/trpc'
import type { AppRouter } from '@sitefreq/api/appRouter'
import { useMutation, useQuery } from '@tanstack/vue-query'
import type { inferRouterInputs } from '@trpc/server'

type Sent = inferRouterInputs<AppRouter>['adminEmail']
/** Who the site's email is from, as it's saved. */
export type EmailFrom = Sent['saveFrom']

const emailKey = ['email']

/** The site's email settings, for its admin page. A saved password is never among them. */
export const useEmailSettings = () =>
	useQuery({ queryKey: emailKey, queryFn: () => trpc.adminEmail.get.query() })

/** What changes them. Each form says itself why its save failed; the switch leaves it to a toast. */
export function useEmailChanges() {
	const change = <Input>(save: (input: Input) => Promise<void>) =>
		useReloadingMutation(emailKey, save, undefined, { showsOwnError: true }).mutateAsync
	return {
		setUp: change((input: Sent['setUp']) => trpc.adminEmail.setUp.mutate(input)),
		changeMailAccount: change((input: Sent['changeMailAccount']) =>
			trpc.adminEmail.changeMailAccount.mutate(input),
		),
		saveFrom: change((input: EmailFrom) => trpc.adminEmail.saveFrom.mutate(input)),
		savePeople: change((input: Sent['savePeople']) => trpc.adminEmail.savePeople.mutate(input)),
		turn: useReloadingMutation(emailKey, (isOn: boolean) =>
			trpc.adminEmail.turn.mutate({ isOn }),
		),
	}
}

/** Sends a test email to those who get alerts. The page says how it went. */
export const useTestEmail = () =>
	useMutation({
		mutationFn: () => trpc.adminEmail.sendTest.mutate(),
		meta: { showsOwnError: true },
	})
