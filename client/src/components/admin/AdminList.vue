<template>
	<SfStatusDisplay v-if="loading" state="loading" />
	<SfStatusDisplay v-else-if="loadFailed" state="error" message="This list couldn't be loaded." />
	<SfStatusDisplay v-else-if="empty" state="empty" :message="emptyMessage" />
	<!-- The card is an inset that bleeds: where the page has stacked to one column (a phone, beside
	     the side nav) it reaches the screen's edges with its rows on the page's line; side by side
	     its padding is its margin. The scroll area spans the card, so rows scroll to its edges.
	     Its edges are marked while it touches the screen's, for the theme's look there. -->
	<div
		v-else
		ref="card"
		class="sf-depth-1 sf-size-2xs sl-inset sl-bleed"
		:class="{ 'sf-is-edge-left': isEdgeLeft, 'sf-is-edge-right': isEdgeRight }"
	>
		<div
			ref="tableWrap"
			class="sl-scroll-x sl-bleed sl-inset-line"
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
import { useScreenEdges } from '#/composables/useScreenEdges'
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
const card = ref<HTMLElement | null>(null)
const { left: isEdgeLeft, right: isEdgeRight } = useScreenEdges(card)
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
