<template>
	<div class="sl-columns sl-collapse-sm sf-gap-sm" style="--sl-cols: repeat(2, minmax(0, 1fr))">
		<FormField v-slot="{ control }" label="From name">
			<SfTextField v-model="from.fromName" required v-bind="control" />
		</FormField>
		<FormField v-slot="{ control }" label="From address">
			<SfTextField
				v-model="from.fromAddress"
				type="email"
				placeholder="hello@example.com"
				required
				v-bind="control"
			/>
		</FormField>
	</div>
</template>

<script setup lang="ts">
import FormField from '#/components/input/FormField.vue'
import SfTextField from '#/components/ui/SfTextField.vue'
import type { EmailFrom } from '#/services/email'

// Who email is from.
const from = defineModel<EmailFrom>({ required: true })
</script>
