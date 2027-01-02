<template>
	<SfPageShell title="Hosting">
		<SfStatusDisplay v-if="isPending" state="loading" />
		<SfStatusDisplay
			v-else-if="!data"
			state="error"
			message="The site's hosting couldn't be loaded."
		/>
		<SfStatusDisplay
			v-else-if="data.state === 'not-connected'"
			state="empty"
			message="This site isn't connected to its host, so its key can't be added here. Connecting it is in the hosting guide."
		/>
		<div v-else class="hosting-settings sl-stack sf-gap-lg">
			<section
				class="sf-depth-1 sf-flush sl-stack sf-gap-none sf-divide-y"
				aria-labelledby="host-key"
			>
				<div class="sl-stack sf-size-md sf-gap-none">
					<h2 id="host-key" class="sf-heading-3">{{ data.words.host }} key</h2>
					<p class="sf-text-sm sf-loudness-1">
						The site uses it for {{ data.words.uses }}.
					</p>
				</div>
				<EditableSetting
					v-if="data.keyPage"
					label="Key"
					:value="data.keyEnd ? `••••${data.keyEnd}` : 'None yet'"
					:button-label="data.state === 'saved' ? 'Replace' : 'Add'"
					:save="() => saveKey(typedKey)"
					@open="typedKey = ''"
				>
					<p class="sf-text-sm">
						<a class="sf" :href="data.keyPage" target="_blank" rel="noopener"
							>Make the key on {{ data.words.host }}</a
						>, with its name and permissions filled in, then paste it here.
					</p>
					<FormField v-slot="{ control }" label="Key">
						<!-- Not this site's password, which a browser would offer. -->
						<SfTextField
							v-model="typedKey"
							type="password"
							autocomplete="off"
							required
							v-bind="control"
						/>
					</FormField>
				</EditableSetting>
				<EditableSetting
					v-else
					label="Key"
					:value="
						data.keyEnd
							? `••••${data.keyEnd}`
							: `Set in part in ${data.words.host}'s settings`
					"
				>
					<template #detail>{{
						data.missing.length
							? `Missing there: ${data.missing.join(', ')}`
							: `Set in ${data.words.host}'s settings as ${data.words.keySetting}, and changed there`
					}}</template>
				</EditableSetting>
			</section>
		</div>
	</SfPageShell>
</template>

<script setup lang="ts">
import EditableSetting from '#/components/admin/EditableSetting.vue'
import FormField from '#/components/input/FormField.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import SfTextField from '#/components/ui/SfTextField.vue'
import { useHosting, useSaveHostingKey } from '#/services/hosting'
import { ref } from 'vue'

// The site's key to its host (docs/hosting.md, "The site's key to its host"): pasted here and kept
// sealed, unless the host's settings set it, when it's changed there. The words are the host's.
const { data, isPending } = useHosting()
const saveKey = useSaveHostingKey()
const typedKey = ref('')
</script>

<style scoped>
@layer ui {
	/* A setting and its button stay near enough to read as one line. */
	.hosting-settings {
		inline-size: 100%;
		max-inline-size: 45rem;
	}
}
</style>
