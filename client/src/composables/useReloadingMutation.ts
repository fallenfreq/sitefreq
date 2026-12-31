import { noAnswer } from '#/services/failureKinds'
import { type MutationMeta, useMutation, useQueryClient } from '@tanstack/vue-query'

/** A write that then reads its list again (`queryKey`), saved or refused, so it shows what the server
 * has; with no answer, reading again would get none either. One that fails says why
 * (config/queryClient.ts), unless its `meta` says its page does. With a key of its own, others can tell
 * while it runs. */
export function useReloadingMutation<Input, Answer>(
	queryKey: string[],
	save: (input: Input) => Promise<Answer>,
	mutationKey?: string[],
	meta?: MutationMeta,
) {
	const queryClient = useQueryClient()
	return useMutation({
		...(mutationKey && { mutationKey }),
		...(meta && { meta }),
		mutationFn: save,
		onSettled: (_data, error) =>
			noAnswer(error) ? undefined : queryClient.invalidateQueries({ queryKey }),
	})
}
