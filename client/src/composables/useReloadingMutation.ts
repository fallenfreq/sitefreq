import { noAnswer } from '#/services/failureKinds'
import { useMutation, useQueryClient } from '@tanstack/vue-query'

/** A write that then reads its list again (`queryKey`), saved or refused, so it shows what the server
 * has; with no answer, reading again would get none either. One that fails says why
 * (config/queryClient.ts). With a key of its own, others can tell while it runs. */
export function useReloadingMutation<Input, Answer>(
	queryKey: string[],
	save: (input: Input) => Promise<Answer>,
	mutationKey?: string[],
) {
	const queryClient = useQueryClient()
	return useMutation({
		...(mutationKey && { mutationKey }),
		mutationFn: save,
		onSettled: (_data, error) =>
			noAnswer(error) ? undefined : queryClient.invalidateQueries({ queryKey }),
	})
}
