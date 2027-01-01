<template>
	<!-- A row's or column's handle: a bar along its side, pressed for its menu or dragged. Its place is
	     its user's to give. -->
	<div class="table-handle" :class="`table-handle--${axis}`">
		<SfPopover
			v-model:open="isOpen"
			:placement="axis === 'row' ? 'right' : 'bottom'"
			class="sf-size-xs"
			close-on-click
		>
			<template #trigger="trigger">
				<SfTooltip
					class="table-handle__place"
					:text="isShown ? hint : ''"
					:placement="axis === 'row' ? 'left' : 'bottom'"
				>
					<Transition
						appear
						enter-from-class="sf-is-entering"
						leave-active-class="sf-is-leaving"
					>
						<button
							v-if="isShown"
							v-bind="trigger"
							type="button"
							class="table-handle__bar sf sf-drag-handle sf-depth-2 sf-is-overlay sf-flush sf-on-hover"
							:class="{
								'table-handle__bar--away': isAway,
								'sf-on-dragging': isDragged,
							}"
							:aria-label="label"
							@pointerdown="onPress"
							@click.capture="onClick"
							@pointerenter="emit('point', true)"
							@pointerleave="emit('point', false)"
							@focus="emit('point', true)"
							@blur="emit('point', false)"
						/>
					</Transition>
				</SfTooltip>
			</template>
			<SfMenu v-if="isOpen">
				<template v-for="item in items" :key="item.words">
					<li v-if="item.isApart" aria-hidden="true"><hr class="sf" /></li>
					<li>
						<SfMenuItem
							:disabled="item.isDisabled ?? false"
							:pressed="item.isOn"
							:variant="item.isDanger ? 'danger' : undefined"
							@click="emit('pick', item)"
						>
							<MaterialIcon>{{ item.icon }}</MaterialIcon>
							{{ item.words }}
						</SfMenuItem>
					</li>
				</template>
			</SfMenu>
		</SfPopover>
	</div>
</template>

<script setup lang="ts">
import SfTooltip from '#/components/SfTooltip.vue'
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import SfMenu from '#/components/ui/SfMenu.vue'
import SfMenuItem from '#/components/ui/SfMenuItem.vue'
import SfPopover from '#/components/ui/SfPopover.vue'
import type { Axis } from '#/tableLines/table'
import type { MenuItem } from './menu'
import { useDrag, type Point } from './useDrag'

const { axis } = defineProps<{
	axis: Axis
	label: string
	/** What its tooltip says. */
	hint: string
	/** What its menu offers. */
	items: readonly MenuItem[]
	isShown: boolean
	/** Kept for what it's in the middle of, with its row or column off the screen. */
	isAway: boolean
	isDragged: boolean
}>()
const isOpen = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{
	/** The pointer or the keys come to it, or leave it. */
	point: [isHere: boolean]
	pick: [item: MenuItem]
	dragStart: []
	/** Every frame, with where the pointer is along its way. */
	dragMove: [point: number]
	/** Where it's let go along its way, or null, given up. */
	dragEnd: [point: number | null]
}>()

const along = ({ x, y }: Point) => (axis === 'row' ? y : x)
const { onPress, onClick } = useDrag({
	start: () => {
		emit('dragStart')
	},
	move: (point) => {
		emit('dragMove', along(point))
	},
	end: (point) => {
		emit('dragEnd', point && along(point))
	},
})
</script>

<style scoped>
@layer ui {
	/* Centred on its line, a little short of its row's or column's ends. */
	.table-handle__place {
		position: absolute;
	}
	.table-handle--row .table-handle__place {
		inset-block: 4px;
		left: 0;
		translate: -50%;
	}
	.table-handle--column .table-handle__place {
		inset-inline: 4px;
		top: 0;
		translate: 0 -50%;
	}
	/* How it looks, and how thick it is, are the theme's. */
	.table-handle__bar {
		position: relative;
		flex: 1;
		cursor: grab;
		touch-action: none;
	}
	.table-handle__bar.sf-on-dragging {
		cursor: grabbing;
	}
	/* Out of sight but not hidden, which would take the keys from it. */
	.table-handle__bar--away {
		opacity: 0;
		pointer-events: none;
	}
	/* What can be pressed: all along the row or column, and to both sides of the bar. */
	.table-handle__bar::after {
		content: '';
		position: absolute;
	}
	.table-handle--row .table-handle__bar::after {
		inset: -6px -5px -6px -9px;
	}
	.table-handle--column .table-handle__bar::after {
		inset: -9px -6px -5px;
	}
	/* A finger's reach: out past the row's, and over the heading's own room, as the toolbar is above
	   the column's. */
	@media (pointer: coarse) {
		.table-handle--row .table-handle__bar::after {
			inset: -6px -9px -6px -23px;
		}
		.table-handle--column .table-handle__bar::after {
			inset: -9px -6px -15px;
		}
	}
}
</style>
