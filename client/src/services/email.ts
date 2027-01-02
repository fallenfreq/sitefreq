import { useReloadingMutation } from '#/composables/useReloadingMutation'
import { trpc } from '#/trpc'
import type { AppRouter, EmailState, EmailWaiting } from '@sitefreq/api/appRouter'
import { useMutation, useQuery } from '@tanstack/vue-query'
import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'

type Sent = inferRouterInputs<AppRouter>['adminEmail']
type Answered = inferRouterOutputs<AppRouter>['adminEmail']
/** Who the site's email is from, as it's saved. */
export type EmailFrom = Sent['saveFrom']
/** A way the site sends email. */
export type SentWith = Answered['get']['ways'][number]
export type { EmailState, EmailWaiting }

const emailKey = ['email']

/** The site's email settings, for its admin page. A saved password is never among them. */
export const useEmailSettings = () =>
	useQuery({ queryKey: emailKey, queryFn: () => trpc.adminEmail.get.query() })

/** Whether the way saved is ready to send, and who still waits to be sent to: asked for on its own,
 * as it asks the site's host, once email is on. Reloaded with the settings. */
export const useEmailState = (isOn: MaybeRefOrGetter<boolean>) =>
	useQuery({
		queryKey: [...emailKey, 'state'],
		queryFn: () => trpc.adminEmail.state.query(),
		enabled: computed(() => toValue(isOn)),
	})

/** What changes them. Each form says itself why its save failed; the switch leaves it to a toast. */
export function useEmailChanges() {
	const change = <Input>(save: (input: Input) => Promise<void>) =>
		useReloadingMutation(emailKey, save, undefined, { showsOwnError: true }).mutateAsync
	return {
		setUp: change((input: Sent['setUp']) => trpc.adminEmail.setUp.mutate(input)),
		changeWay: change((input: Sent['changeWay']) => trpc.adminEmail.changeWay.mutate(input)),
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
