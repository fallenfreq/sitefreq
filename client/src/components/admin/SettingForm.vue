<template>
	<form ref="form" class="sl-stack sf-gap-md" @submit.prevent="submit">
		<slot />
		<!-- pre-line: a refusal of the server's can be several lines. -->
		<p
			v-if="problem"
			class="sf-text-sm sf-variant-danger"
			role="alert"
			style="white-space: pre-line"
		>
			{{ problem }}
		</p>
		<div class="sl-cluster sl-align-x-end sf-gap-sm">
			<SfButton :disabled="isSaving" @click="close">Cancel</SfButton>
			<SfButton type="submit" :loudness="3" variant="primary" :loading="isSaving">
				{{ saveButtonLabel }}
			</SfButton>
		</div>
	</form>
</template>

<script setup lang="ts">
import SfButton from '#/components/ui/SfButton.vue'
import { errorMessage, logProblem } from '#/services/errors'
import { onMounted, ref, useTemplateRef } from 'vue'

// The boxes that change a setting, in its slot. It says itself why a save failed, and stays open.
const { save, saveButtonLabel = 'Save' } = defineProps<{
	save: () => Promise<void>
	/** What its button says. */
	saveButtonLabel?: string
}>()
/** Saved, or cancelled; and whether focus was in it. */
const emit = defineEmits<{ close: [hadFocus: boolean] }>()

// It opens where a button was pressed, so typing starts in its first box.
const form = useTemplateRef('form')
onMounted(() => form.value?.querySelector('input')?.focus())
const close = () => emit('close', form.value?.contains(document.activeElement) ?? false)

const isSaving = ref(false)
const problem = ref<string | null>(null)
async function submit() {
	isSaving.value = true
	problem.value = null
	try {
		await save()
		close()
	} catch (error) {
		logProblem(error, 'Setting not saved')
		problem.value = errorMessage(error)
	} finally {
		isSaving.value = false
	}
}
</script>
