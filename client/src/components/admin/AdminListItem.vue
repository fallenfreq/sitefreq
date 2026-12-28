<template>
	<tr class="sf">
		<td class="sf">
			<span class="sf-loudness-3" style="white-space: nowrap">{{ name || '—' }}</span>
		</td>
		<td class="sf">
			<code class="sf sf-loudness-1 sf-text-xs" style="white-space: nowrap">/{{ slug }}</code>
			<p v-if="addressProblem" class="sf-text-xs sf-variant-warning">{{ addressProblem }}</p>
		</td>
		<td class="sf">
			<slot name="meta" />
		</td>
		<!-- width: 1px — table idiom: the column shrinks to fit its control. -->
		<td class="sf" style="width: 1px">
			<SfSwitch
				:model-value="published"
				aria-label="Published"
				@update:model-value="$emit('update:published', $event)"
			/>
		</td>
		<td class="sf sl-pin-right sf-boundary-left" style="width: 1px">
			<!-- Small text, as the table's; every row takes it. -->
			<SfOverflowMenu tooltip="Actions" class="sf-text-sm">
				<slot name="actions" />
			</SfOverflowMenu>
		</td>
	</tr>
</template>

<script setup lang="ts">
import SfOverflowMenu from '#/components/ui/SfOverflowMenu.vue'
import SfSwitch from '#/components/ui/SfSwitch.vue'
defineProps<{
	name: string
	slug: string
	published: boolean
	/** What's said when the address its slug makes is taken; none when it isn't. */
	addressProblem?: string | null
}>()
defineEmits<{ 'update:published': [value: boolean] }>()
</script>
