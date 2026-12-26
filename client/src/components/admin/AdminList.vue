<template>
	<SfStatusDisplay v-if="loading" state="loading" />
	<SfStatusDisplay v-else-if="loadFailed" state="error" message="This list couldn't be loaded." />
	<SfStatusDisplay v-else-if="empty" state="empty" :message="emptyMessage" />
	<div v-else class="sf-depth-1 sf-size-2xs">
		<div
			ref="tableWrap"
			class="sl-scroll-x"
			:class="{
				'sf-is-overflow-left': isOverflowLeft,
				'sf-is-overflow-right': isOverflowRight,
			}"
		>
			<table class="admin-table sf">
				<thead class="sf">
					<tr class="sf">
						<slot name="header" />
					</tr>
				</thead>
				<tbody class="sf">
					<slot />
				</tbody>
			</table>
		</div>
	</div>
</template>

<script setup lang="ts">
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import { useScrollOverflow } from '#/composables/useScrollOverflow'
import { ref } from 'vue'

defineProps<{
	loading?: boolean
	// The list's read failed with nothing to show (TanStack's isLoadingError).
	loadFailed?: boolean
	empty?: boolean
	// What it says when empty, in the list's own words ("No tags yet.").
	emptyMessage: string
}>()

const tableWrap = ref<HTMLElement | null>(null)
const { left: isOverflowLeft, right: isOverflowRight } = useScrollOverflow(tableWrap)
</script>

<style>
@layer ui {
	.admin-table {
		width: 100%;
	}
	/* Headers stay on one line (the table scrolls sideways instead) and aren't picked up
	   when selecting rows of text. */
	.admin-table th {
		white-space: nowrap;
		user-select: none;
	}
}
</style>
