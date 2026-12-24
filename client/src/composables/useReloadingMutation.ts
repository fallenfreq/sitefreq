import { noAnswer } from '#/services/errors'
import { useMutation, useQueryClient } from '@tanstack/vue-query'

/** A write that then reads its list again (`queryKey`), saved or refused, so it shows what the server
 * has; with no answer, reading again would get none either. One that fails says why
 * (config/queryClient.ts). */
export function useReloadingMutation<Input>(
	queryKey: string[],
	save: (input: Input) => Promise<unknown>,
) {
	const queryClient = useQueryClient()
	return useMutation({
		mutationFn: save,
		onSettled: (_data, error) =>
			noAnswer(error) ? undefined : queryClient.invalidateQueries({ queryKey }),
	})
}
