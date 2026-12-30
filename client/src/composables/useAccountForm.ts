import { accountProfileKey, type AccountProfile } from '#/composables/useAccountProfile'
import { useLeaveGuard } from '#/saving/leaveGuard'
import { errorMessage, logProblem } from '#/services/errors'
import { trpc } from '#/trpc'
import { genderOptions, knownLanguage } from '#/utils/accountOptions'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { reactive, ref, watch, type Ref } from 'vue'

type GenderChoice = (typeof genderOptions)[number]['value']
type ProfileChanges = Parameters<typeof trpc.account.updateProfile.mutate>[0]

// The profile as the form shows it.
interface AccountForm {
	firstName: string
	lastName: string
	displayName: string
	nickname: string
	language: string
	gender: GenderChoice
}
const asForm = (saved: AccountProfile): AccountForm => ({
	firstName: saved.firstName,
	lastName: saved.lastName,
	displayName: saved.displayName,
	nickname: saved.nickname,
	language: knownLanguage(saved.language),
	gender: saved.gender ?? '',
})

// Each field still as it was known takes the newly loaded value.
function takeUnedited<T extends object>(form: T, known: T, reloaded: T) {
	for (const field in reloaded) if (form[field] === known[field]) form[field] = reloaded[field]
}

export function useAccountForm(profile: Ref<AccountProfile>) {
	const form = reactive(asForm(profile.value))
	// What the server is known to have: as last read, or as saved since.
	let known = asForm(profile.value)
	// A reload changes only the fields not being edited: what's typed meanwhile stays.
	watch(profile, (saved) => {
		const read = asForm(saved)
		takeUnedited(form, known, read)
		known = read
	})

	// Only the fields changed, so a form open from before doesn't put back what was changed elsewhere
	// since, nor clear a language it doesn't offer (docs/database.md, "A write sends only what
	// changed").
	const changes = (): ProfileChanges => {
		const changed: ProfileChanges = {}
		if (form.firstName !== known.firstName) changed.firstName = form.firstName
		if (form.lastName !== known.lastName) changed.lastName = form.lastName
		if (form.displayName !== known.displayName) changed.displayName = form.displayName
		if (form.nickname !== known.nickname) changed.nickname = form.nickname
		if (form.language !== known.language) changed.language = form.language
		if (form.gender !== known.gender) changed.gender = form.gender || null
		return changed
	}

	// The form says itself why a save failed.
	const queryClient = useQueryClient()
	const update = useMutation({
		mutationFn: (changed: ProfileChanges) => trpc.account.updateProfile.mutate(changed),
		meta: { showsOwnError: true },
	})

	const saveSuccess = ref(false)
	const saveError = ref<string | null>(null)

	watch(form, () => {
		saveError.value = null
		// Not by a reload, which leaves nothing to save.
		if (hasChanges()) saveSuccess.value = false
	})

	async function saveNow() {
		saveSuccess.value = false
		saveError.value = null
		const sent = { ...form }
		try {
			await update.mutateAsync(changes())
			known = sent
			// Not beside what's typed since.
			saveSuccess.value = !hasChanges()
			// As the server has it now (without spaces round a name). Not part of the save: it's saved
			// whether or not this arrives.
			void queryClient.invalidateQueries({ queryKey: accountProfileKey })
		} catch (error) {
			logProblem(error, 'Profile save failed')
			saveError.value = errorMessage(error)
		}
	}

	const hasChanges = () => Object.keys(changes()).length > 0
	let underWay: Promise<void> | null = null
	const saveAccount = async () => {
		underWay = saveNow()
		await underWay
		underWay = null
	}
	useLeaveGuard({
		hasUnsaved: hasChanges,
		saveUnderWay: () => underWay,
		question: 'Leave without saving your changes?',
	})

	return { form, saving: update.isPending, saveSuccess, saveError, saveAccount }
}
