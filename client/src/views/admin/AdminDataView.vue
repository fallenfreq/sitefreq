<template>
	<SfPageShell title="Data">
		<p class="sf-loudness-1">
			What’s kept in one place and shown in many. Anyone can read it: it’s sent with every
			page.
		</p>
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
				<!-- One an admin added has a type of its own to write, above its value. -->
				<template v-if="entry.type !== null">
					<h2 :id="`${entry.id}-label`" class="sf-heading-3">{{ entry.label }}</h2>
					<p v-if="inPages(entry)?.inText.length" class="sf-text-sm sf-loudness-1">
						In a page:
						<template v-for="(written, i) in inPages(entry)?.inText" :key="written"
							>{{ i ? ', ' : '' }}<code class="sf">{{ written }}</code></template
						>
					</p>
					<p v-if="inPages(entry)?.inSettings" class="sf-text-sm sf-loudness-1">
						In a block’s setting:
						<code class="sf">{{ inPages(entry)?.inSettings }}</code>
					</p>
					<FormField
						:id="`${entry.id}-type`"
						v-slot="{ control }"
						label="Type"
						help="A JSON Schema, which the value is checked by."
						:problem="entry.typeRefusal"
					>
						<CodeField
							v-model="entry.type"
							language="json"
							:control="control"
							:problems-in="problemsInType"
							@update:model-value="onEdited(entry)"
						/>
					</FormField>
				</template>
				<FormField
					:id="entry.type === null ? entry.id : `${entry.id}-value`"
					v-slot="{ control }"
					:label="entry.type === null ? entry.label : 'Value'"
					:help="entry.help ?? ''"
					:problem="entry.refusal"
					:is-heading="entry.type === null"
				>
					<SfTextField
						v-if="entry.editedAs === 'text'"
						v-model="entry.text"
						v-bind="control"
						@update:model-value="onEdited(entry)"
					/>
					<PictureField
						v-else-if="entry.editedAs === 'picture'"
						v-model="entry.text"
						:control="control"
						@update:model-value="onEdited(entry)"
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
				<!-- It can still be saved: only these blocks can't show it. -->
				<p
					v-for="refused in refusedOnPages(entry)"
					:key="refused"
					class="sf-text-sm sf-variant-warning"
					role="status"
				>
					{{ refused }}
				</p>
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
					<SfButton
						v-if="entry.type !== null"
						variant="danger"
						:disabled="isSaving"
						:aria-describedby="`${entry.id}-label`"
						@click="deleteEntry(entry)"
					>
						Delete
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

			<form
				class="sf-depth-1 sl-stack sf-gap-sm"
				aria-labelledby="add-entry-label"
				@submit.prevent="addEntry"
			>
				<h2 id="add-entry-label" class="sf-heading-3">Add an entry</h2>
				<FormField
					id="new-entry"
					v-slot="{ control }"
					label="Name"
					help="Small letters, numbers and _, such as opening_hours. It can’t be changed later."
					:problem="addProblem"
				>
					<SfTextField
						v-model="newName"
						autocapitalize="none"
						autocomplete="off"
						v-bind="control"
						@update:model-value="addProblem = null"
					/>
				</FormField>
				<div class="sl-cluster">
					<SfButton type="submit" :disabled="isSaving">Add</SfButton>
				</div>
			</form>
		</template>
	</SfPageShell>
</template>

<script setup lang="ts">
import CodeField from '#/components/editor/CodeField.vue'
import FormField from '#/components/input/FormField.vue'
import PictureField from '#/components/input/PictureField.vue'
import SfButton from '#/components/ui/SfButton.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import SfTextField from '#/components/ui/SfTextField.vue'
import { useDataEntries, type OpenEntry } from '#/composables/useDataEntries'
import { problemsIn, problemsInType, writtenInPages } from '#/siteData/writtenEntry'

// The site's saved data (T-304): an entry each, as the server lists them, and a way to add more (T-316).
const {
	entries,
	isPending,
	isLoadingError,
	isSaving,
	saveEntry,
	refusedOnPages,
	onEdited,
	newName,
	addProblem,
	addEntry,
	deleteEntry,
} = useDataEntries()

const inPages = ({ id, savedType, savedText }: OpenEntry) =>
	savedType === null ? null : writtenInPages(id, savedType, savedText)
</script>
