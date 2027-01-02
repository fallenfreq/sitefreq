<template>
	<fieldset>
		<legend class="sf-text-sm">Sent with</legend>
		<div class="sl-cluster sf-gap-md">
			<label v-for="way in ways" :key="way" class="sl-cluster sl-squeeze sf-gap-xs">
				<input
					v-model="sentWith"
					type="radio"
					class="sf"
					:name="name"
					:value="way"
					required
				/>
				{{ wayNames[way] }}
			</label>
		</div>
	</fieldset>
</template>

<script lang="ts">
import type { SentWith } from '#/services/email'

/** Each way, as the page names it. */
export const wayNames: Record<SentWith, string> = {
	cloudflare: 'Cloudflare',
	mailAccount: 'Your mail account',
}
</script>

<script setup lang="ts">
import { useId } from 'vue'

// How email is sent, chosen from the ways given. None is chosen until someone does, so nobody is
// steered to one.
defineProps<{ ways: SentWith[] }>()
const sentWith = defineModel<SentWith | null>({ required: true })
const name = useId()
</script>
