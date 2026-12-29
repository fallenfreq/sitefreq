<template>
	<SfPageShell title="Data">
		<SfStatusDisplay v-if="isPending" state="loading" />
		<SfStatusDisplay
			v-else-if="isLoadingError"
			state="error"
			message="The site's data couldn't be loaded."
		/>
		<template v-else>
			<form
				v-for="entry in entries"
				:key="entry.id"
				class="sf-depth-1 sl-stack sf-gap-sm"
				:aria-labelledby="`${entry.id}-label`"
				@submit.prevent="saveEntry(entry)"
			>
				<FormField
					:id="entry.id"
					v-slot="{ control }"
					:label="entry.label"
					:help="entry.help"
					:problem="entry.refusal"
					is-heading
				>
					<input
						v-if="entry.editedAs === 'text'"
						v-model="entry.text"
						class="sf sf-field"
						v-bind="control"
						@input="onEdited(entry)"
					/>
					<CodeField
						v-else
						v-model="entry.text"
						language="json"
						:control="control"
						:problems-in="(text: string) => problemsIn({ ...entry, text })"
						@update:model-value="onEdited(entry)"
					/>
				</FormField>
				<!-- pre-line: a refusal of the server's can be several lines. -->
				<p
					v-if="entry.saveProblem"
					class="sf-text-sm sf-variant-danger"
					role="alert"
					style="white-space: pre-line"
				>
					{{ entry.saveProblem }}
				</p>
				<div class="sl-cluster sl-align-y-center sf-gap-sm">
					<SfButton
						type="submit"
						:loudness="3"
						variant="primary"
						:loading="entry.state === 'saving'"
						:disabled="isSaving && entry.state !== 'saving'"
						:aria-describedby="`${entry.id}-label`"
					>
						{{ entry.state === 'saving' ? 'Saving…' : 'Save' }}
					</SfButton>
					<span
						v-if="entry.state === 'saved'"
						class="sf-text-sm sf-variant-success"
						role="status"
					>
						Saved
					</span>
				</div>
			</form>
		</template>
	</SfPageShell>
</template>

<script setup lang="ts">
import CodeField from '#/components/editor/CodeField.vue'
import FormField from '#/components/input/FormField.vue'
import SfButton from '#/components/ui/SfButton.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import { problemsIn, useDataEntries } from '#/composables/useDataEntries'

// The site's saved data (T-304): an entry each, as the server lists them.
const { entries, isPending, isLoadingError, isSaving, saveEntry, onEdited } = useDataEntries()
</script>
