<template>
	<div class="sl-columns sf-gap-sm" style="--sl-cols: minmax(0, 1fr) 6rem">
		<FormField v-slot="{ control }" label="Server">
			<SfTextField
				v-model="account.server"
				placeholder="smtp.example.com"
				required
				autocapitalize="none"
				spellcheck="false"
				v-bind="control"
			/>
		</FormField>
		<FormField v-slot="{ control }" label="Port">
			<SfTextField
				v-model="account.port"
				inputmode="numeric"
				pattern="[0-9]+"
				required
				v-bind="control"
			/>
		</FormField>
	</div>
	<div class="sl-columns sl-collapse-sm sf-gap-sm" style="--sl-cols: repeat(2, minmax(0, 1fr))">
		<FormField v-slot="{ control }" label="User name">
			<SfTextField
				v-model="account.userName"
				placeholder="you@example.com"
				required
				autocapitalize="none"
				autocomplete="off"
				spellcheck="false"
				v-bind="control"
			/>
		</FormField>
		<FormField v-slot="{ control }" label="Password">
			<!-- Not this site's password, which a browser would offer. -->
			<SfTextField
				v-model="account.password"
				type="password"
				autocomplete="new-password"
				:placeholder="isSaved ? 'Saved' : ''"
				:required="!isSaved"
				v-bind="control"
			/>
		</FormField>
	</div>
</template>

<script lang="ts">
/** A mail account as it's typed. */
export interface TypedMailAccount {
	server: string
	port: string
	userName: string
	password: string
}
</script>

<script setup lang="ts">
import FormField from '#/components/input/FormField.vue'
import SfTextField from '#/components/ui/SfTextField.vue'

defineProps<{
	/** There's a password saved, which stays unless one is typed. */
	isSaved?: boolean
}>()
const account = defineModel<TypedMailAccount>({ required: true })
</script>
