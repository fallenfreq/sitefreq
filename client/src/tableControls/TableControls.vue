<template>
	<!-- A table's rows and columns: a handle for the row and the column of the cell pointed at, else the
	     cursor's, and a + to add one at the end. -->
	<div ref="controls" class="table-controls" @keydown.esc="editor.view.focus()">
		<div
			v-if="marked"
			class="table-controls__mark sf-on-targeted"
			:style="boxStyle(marked)"
			aria-hidden="true"
		/>
		<div
			v-if="dropLine"
			class="table-controls__mark drop-line sf-border-accent_ink"
			:style="boxStyle(dropLine)"
			aria-hidden="true"
		/>
		<!-- In the order Tab goes through them: the handles, the row's first, then each +. -->
		<template v-for="axis in AXES" :key="axis">
			<TableHandle
				v-if="handles[axis]"
				:axis="axis"
				:style="boxStyle(handles[axis].area)"
				:label="`${NAMES[axis]} ${shown ? numberOf(shown, axis) : ''} menu`"
				:hint="`${NAMES[axis]} menu, or drag to move`"
				:items="shown ? menuOf(axis, shown, actedOn(shown, axis)) : []"
				:is-shown="handles[axis].isShown"
				:is-away="handles[axis].isAway"
				:is-dragged="doing?.axis === axis && doing.what === 'drag'"
				:open="doing?.axis === axis && doing.what === 'menu'"
				@update:open="onMenu(axis, $event)"
				@point="onPoint(axis, $event)"
				@pick="run($event.change)"
				@drag-start="begin({ what: 'drag', axis, point: null })"
				@drag-move="onDragMove(axis, $event)"
				@drag-end="onDragEnd(axis, $event)"
			/>
		</template>
		<template v-for="axis in AXES" :key="axis">
			<div
				v-if="adders[axis]"
				class="table-controls__adder"
				:style="{ left: `${adders[axis].left}px`, top: `${adders[axis].top}px` }"
			>
				<SfTooltip :text="`Add a ${axis}`" :placement="axis === 'row' ? 'bottom' : 'right'">
					<Transition
						appear
						enter-from-class="sf-is-entering"
						leave-active-class="sf-is-leaving"
					>
						<button
							v-if="adders[axis].isShown"
							type="button"
							class="table-controls__add sf sf-icon sf-depth-2 sf-size-2xs sf-is-overlay sf-on-hover"
							:aria-label="`Add a ${axis} at the end`"
							@mousedown.prevent
							@click="addAtEnd(axis)"
						>
							<SfIcon name="plus" />
						</button>
					</Transition>
				</SfTooltip>
			</div>
		</template>
	</div>
</template>

<script setup lang="ts">
import SfTooltip from '#/components/SfTooltip.vue'
import SfIcon from '#/components/ui/SfIcon.vue'
import { addLine, moveLines } from '#/tableLines/changes'
import {
	count,
	howMany,
	withMerged,
	withSelected,
	type Axis,
	type CellAt,
	type TableAt,
} from '#/tableLines/table'
import type { Transaction } from '@tiptap/pm/state'
import type { Editor } from '@tiptap/vue-3'
import { computed, nextTick, onMounted, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue'
import { cellUnder } from './cellUnder'
import { isEmpty, measure, seenBetween, tableElement, type Area } from './measure'
import { menuOf } from './menu'
import { adderPlace, dropAt, edgePlace, handlePlace } from './places'
import { scrollAtEdge } from './scrollAtEdge'
import TableHandle from './TableHandle.vue'
import { useShownCell } from './useShownCell'

const { editor, topInset } = defineProps<{
	editor: Editor
	/** How much of the screen's top is under a bar, in pixels. */
	topInset: number
}>()

const AXES = ['row', 'column'] as const
const NAMES = { row: 'Row', column: 'Column' }

// --- What the controls are for, and what's done to it ---

const controls = useTemplateRef('controls')
const { shown, isPointedAt, pointAt, state } = useShownCell(editor)

const actedOn = (cell: CellAt, axis: Axis) => withSelected(state.value, cell, axis)
/** Which row or column it is, as a person counts them. */
const numberOf = (cell: CellAt, axis: Axis) => howMany(cell.table, axis, [0, cell[axis][1]])

const run = (change: (tr: Transaction) => void) =>
	editor
		.chain()
		.command(({ tr }) => {
			change(tr)
			return true
		})
		.scrollIntoView()
		.focus()
		.run()
const addAtEnd = (axis: Axis) => {
	const cell = shown.value
	if (cell) run((tr) => addLine(tr, cell.table, axis, count(cell.table, axis)))
}

// --- What the person is doing: one thing at a time ---

// With a menu open or a handle dragged, the controls stay where they are, whatever the pointer crosses.
type Doing = { what: 'menu'; axis: Axis } | { what: 'drag'; axis: Axis; point: number | null }
const doing = shallowRef<Doing | null>(null)
/** The handle the pointer or the keys are on. */
const pointedAt = shallowRef<Axis | null>(null)

const begin = (next: Doing) => {
	pointAt(shown.value)
	doing.value = next
}
// However it ends, the keys go back to the text, unless a press has given them to something else (the
// page's name).
const finish = () => {
	doing.value = null
	pointAt(null)
	const active = document.activeElement
	if (!active || active === document.body || controls.value?.contains(active)) editor.view.focus()
}
// The table gone, or its row or column: there's nothing to do it to.
watch(
	() => doing.value !== null && !isPointedAt.value,
	(isGone) => {
		if (isGone) finish()
	},
)

const isDoing = (what: Doing['what'], axis: Axis) =>
	doing.value?.what === what && doing.value.axis === axis
const onMenu = (axis: Axis, isOpen: boolean) => {
	if (isOpen) begin({ what: 'menu', axis })
	else if (isDoing('menu', axis)) finish()
}
const onPoint = (axis: Axis, isHere: boolean) => {
	if (isHere) pointedAt.value = axis
	else if (pointedAt.value === axis) pointedAt.value = null
}
const onDragMove = (axis: Axis, point: number) => {
	const element = shown.value && tableElement(editor.view, shown.value.table)
	if (!element || !place.value || !isDoing('drag', axis)) return
	scrollAtEdge(element, place.value, axis, point)
	onMoved()
	doing.value = { what: 'drag', axis, point }
}
const onDragEnd = (axis: Axis, point: number | null) => {
	if (!isDoing('drag', axis)) return
	if (point !== null) {
		onDragMove(axis, point)
		const cell = shown.value
		const to = dropsAt.value
		if (cell && to !== null) {
			const lines = actedOn(cell, axis)
			run((tr) => moveLines(tr, cell.table, axis, lines, to))
		}
	}
	finish()
}

// --- Where they are on the screen ---

// Counts what moves the table on the screen, but for a change to the page.
const moves = shallowRef(0)
const onMoved = () => {
	moves.value++
}
const placeOf = (table: TableAt) => measure(editor.view, table, topInset)
const place = computed(() => {
	void moves.value
	return shown.value && placeOf(shown.value.table)
})

// What a handle acts on, with a line round it: all that moves, while it's dragged.
const marked = computed(() => {
	const axis = doing.value?.axis ?? pointedAt.value
	if (!shown.value || !place.value || !axis) return null
	const lines = actedOn(shown.value, axis)
	const all = doing.value?.what === 'drag' ? withMerged(shown.value.table, axis, lines) : lines
	const area = seenBetween(place.value, axis, all)
	return isEmpty(area) ? null : area
})
/** The line a row or column dragged would go to. */
const dropsAt = computed(() => {
	const drag = doing.value?.what === 'drag' ? doing.value : null
	if (drag?.point == null || !shown.value || !place.value) return null
	const lines = actedOn(shown.value, drag.axis)
	return dropAt(place.value, shown.value.table, drag.axis, lines, drag.point)
})
const dropLine = computed(() =>
	place.value && doing.value && dropsAt.value !== null
		? edgePlace(place.value, doing.value.axis, dropsAt.value)
		: null,
)

// What has shown keeps its place while it fades.
interface Handle {
	area: Area
	isShown: boolean
	isAway: boolean
}
const handleOf = (axis: Axis, before: Handle | null): Handle | null => {
	const gone = before && { ...before, isShown: false, isAway: false }
	// Only the one dragged shows, as the line where it would go can fall on the other.
	if (!shown.value || !place.value || (doing.value?.what === 'drag' && !isDoing('drag', axis)))
		return gone
	const area = handlePlace(place.value, shown.value, axis)
	if (area) return { area, isShown: true, isAway: false }
	// Its menu, the finger dragging it and the keys on it are its own, so then it stays.
	const isNeeded = doing.value?.axis === axis || pointedAt.value === axis
	return before?.isShown && isNeeded ? { ...before, isAway: true } : gone
}
const handles = computed((before?: Record<Axis, Handle | null>) => ({
	row: handleOf('row', before?.row ?? null),
	column: handleOf('column', before?.column ?? null),
}))

interface Adder {
	left: number
	top: number
	isShown: boolean
}
const adderOf = (axis: Axis, before: Adder | null): Adder | null => {
	const point = place.value && doing.value?.what !== 'drag' ? adderPlace(place.value, axis) : null
	return point ? { ...point, isShown: true } : before && { ...before, isShown: false }
}
const adders = computed((before?: Record<Axis, Adder | null>) => ({
	row: adderOf('row', before?.row ?? null),
	column: adderOf('column', before?.column ?? null),
}))

const boxStyle = ({ left, top, right, bottom }: Area) => ({
	left: `${left}px`,
	top: `${top}px`,
	width: `${Math.max(0, right - left)}px`,
	height: `${Math.max(0, bottom - top)}px`,
})

// --- The pointer and the keys ---

const onPointerMove = (event: PointerEvent) => {
	if (doing.value || event.pointerType === 'touch') return
	const { target } = event
	if (!(target instanceof Element) || controls.value?.contains(target)) return
	if (!editor.view.hasFocus()) return
	const showing = isPointedAt.value && shown.value ? shown.value.table : null
	pointAt(cellUnder(editor.view, target, event, showing, placeOf))
}

// Alt+F10, the editors' usual key for their controls (TinyMCE, CKEditor, Milkdown): to the cursor's
// row's handle, from which Tab goes on to the others and Esc back to the text.
const onKeydown = async (event: KeyboardEvent) => {
	if (event.key !== 'F10' || !event.altKey || !editor.view.hasFocus()) return
	pointAt(null)
	if (!shown.value) return
	event.preventDefault()
	await nextTick()
	controls.value?.querySelector('button')?.focus()
}

onMounted(() => {
	addEventListener('scroll', onMoved, { capture: true, passive: true })
	addEventListener('resize', onMoved)
	addEventListener('keydown', onKeydown)
	document.addEventListener('pointermove', onPointerMove)
})
onUnmounted(() => {
	removeEventListener('scroll', onMoved, { capture: true })
	removeEventListener('resize', onMoved)
	removeEventListener('keydown', onKeydown)
	document.removeEventListener('pointermove', onPointerMove)
})
</script>

<style scoped>
@layer ui {
	/* Under the block toolbar and the block's handle, over the page. */
	.table-controls > * {
		position: fixed;
		z-index: calc(var(--z-toolbar) - 1);
	}
	.table-controls__mark {
		pointer-events: none;
	}
	/* Centred on its point. */
	.table-controls__adder {
		translate: -50% -50%;
	}
	.table-controls__add {
		display: flex;
		align-items: center;
		justify-content: center;
	}
}
</style>
