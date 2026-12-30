<template>
	<!-- The box sits centred on the screen; focus goes back where it was on close. -->
	<ModalScreen :open="request !== null" :aria-labelledby="labelId" @close="cancelModal">
		<div v-if="request" class="prompt-cover sl-cover">
			<form class="prompt-content sf-depth-3 sl-stack sf-gap-sm" @submit.prevent="submit">
				<!-- A prompt's message is the question its field answers, so it labels the
				     field; a confirm's message is the dialog's heading. -->
				<label
					v-if="request.kind === 'prompt'"
					:id="labelId"
					:for="inputId"
					class="prompt-message sf-heading-2"
				>
					{{ request.message }}
				</label>
				<h2 v-else :id="labelId" class="prompt-message sf-heading-2">
					{{ request.message }}
				</h2>
				<SfTextField
					v-if="request.kind === 'prompt'"
					:id="inputId"
					v-model="userInput"
					type="text"
					:autocapitalize="request.transform ? 'none' : undefined"
					:autocorrect="request.transform ? 'off' : undefined"
					autofocus
				/>
				<div class="sl-cluster sl-align-x-end sf-gap-xs">
					<SfButton
						type="submit"
						:loudness="3"
						:variant="request.kind === 'confirm' ? 'danger' : 'primary'"
					>
						{{ request.kind === 'confirm' ? request.okText : 'Submit' }}
					</SfButton>
					<!-- On a confirm, focus starts here so Enter never confirms by accident. -->
					<SfButton
						:loudness="2"
						:autofocus="request.kind === 'confirm'"
						@click="cancelModal"
					>
						Cancel
					</SfButton>
				</div>
			</form>
		</div>
	</ModalScreen>
</template>

<script setup lang="ts">
import ModalScreen from '#/components/ModalScreen.vue'
import SfButton from '#/components/ui/SfButton.vue'
import SfTextField from '#/components/ui/SfTextField.vue'
import { cancelModal, modalRequest } from '#/services/promptModal'
import { computed, ref, useId, watch } from 'vue'

const labelId = useId()
const inputId = useId()
const request = modalRequest

const rawInput = ref('')
const userInput = computed({
	get: () => rawInput.value,
	set: (value) => {
		const current = request.value
		const transform = current?.kind === 'prompt' ? current.transform : undefined
		rawInput.value = transform ? transform(value) : value
	},
})

watch(request, () => {
	rawInput.value = ''
})

const submit = () => {
	const current = request.value
	if (!current) return
	request.value = null
	if (current.kind === 'prompt') current.resolve(rawInput.value)
	else current.resolve(true)
}
</script>

<style scoped>
@layer ui {
	/* sl-cover centres the box; the page margin keeps it off the screen edges on phones. */
	.prompt-cover {
		block-size: 100%;
		padding-inline: var(--sf-spacing_page);
	}

	/* sl-cover centres its child at its content width; the box fills up to its cap. */
	.prompt-content {
		width: 100%;
		max-width: 32rem;
	}

	/* Messages may hold line breaks. */
	.prompt-message {
		white-space: pre-line;
	}
}
</style>
