<template>
	<SfPageShell title="Theme states">
		<p class="sf-loudness-1">
			Everything a theme can draw, in every state, as the themes that are on draw it. Hover,
			pressed and focus are shown on many elements at once by changing this tab's copy of the
			stylesheet; nothing is saved. Play takes a column's look off and puts it back on, so the
			theme's motion both ways shows. Contrast is axe-core's, for text only: lines, edges and
			focus rings are for the eye.
		</p>

		<div class="pickers sl-cluster sf-gap-md">
			<label class="sf">
				Colour role
				<select v-model="variant" class="sf sf-field">
					<option value="">None</option>
					<option v-for="name in VARIANTS" :key="name" :value="name">{{ name }}</option>
				</select>
			</label>
			<label class="sf">
				Loudness
				<select v-model="loudness" class="sf sf-field">
					<option value="">None</option>
					<option v-for="name in LOUDNESSES" :key="name" :value="name">{{ name }}</option>
				</select>
			</label>
			<label class="sf">
				Surface
				<select v-model="depth" class="sf sf-field">
					<option v-for="name in DEPTHS" :key="name" :value="name">{{ name }}</option>
				</select>
			</label>
			<label class="sf">
				States together, for
				<select v-model="pairRow" class="sf sf-field">
					<option value="">Nothing picked</option>
					<option v-for="row in ROWS" :key="row.key" :value="row.key">
						{{ row.label }}
					</option>
				</select>
			</label>
		</div>
		<p class="measuring sf-text-sm sf-loudness-1" aria-live="polite">{{ measuring }}</p>

		<section v-if="pairs" aria-labelledby="pairs-heading">
			<h2 id="pairs-heading" class="sf">{{ pairs.row.label }}: states together</h2>
			<div
				ref="pairsBox"
				:class="[
					'grid-box sl-scroll-x sl-scroll-y sl-scrollbars',
					{
						'sf-is-overflow-top': pairsOverflow.top.value,
						'sf-is-overflow-right': pairsOverflow.right.value,
						'sf-is-overflow-bottom': pairsOverflow.bottom.value,
						'sf-is-overflow-left': pairsOverflow.left.value,
					},
				]"
			>
				<div :class="['grid', depth]" :style="{ '--columns': pairs.columns.length }">
					<span
						v-for="column in pairs.columns"
						:key="column.key"
						class="column-head sl-pin-top"
					>
						<span>{{ column.label }}</span>
						<SfButton
							v-if="column.key !== AT_REST.key"
							size="2xs"
							:aria-label="`Play ${column.label}`"
							@click="pairPlays.play(column.key)"
						>
							Play
						</SfButton>
					</span>
					<template v-for="(rowColumn, i) in pairs.columns" :key="rowColumn.key">
						<span class="row-head sl-pin-left">{{ rowColumn.label }}</span>
						<div
							v-for="(column, j) in pairs.columns"
							:key="column.key"
							class="cell"
							:data-cell="
								j > i ? cellKey('pairs', rowColumn.key, column.key) : undefined
							"
						>
							<template v-if="j > i">
								<SampleCell
									:sample="pairs.row.sample"
									:column="together(rowColumn, column)"
									:wearing="pairPlays.isOff(column.key) ? rowColumn : undefined"
									:extra="extra"
								/>
								<CellAnswer
									v-if="applies(pairs.row.sample, together(rowColumn, column))"
									:check="checkOf(cellKey('pairs', rowColumn.key, column.key))"
								/>
							</template>
						</div>
					</template>
					<span class="corner sl-pin-top sl-pin-left" />
				</div>
			</div>
		</section>

		<section aria-labelledby="states-heading">
			<h2 id="states-heading" class="sf">Every state</h2>
			<div
				ref="statesBox"
				:class="[
					'grid-box sl-scroll-x sl-scroll-y sl-scrollbars',
					{
						'sf-is-overflow-top': statesOverflow.top.value,
						'sf-is-overflow-right': statesOverflow.right.value,
						'sf-is-overflow-bottom': statesOverflow.bottom.value,
						'sf-is-overflow-left': statesOverflow.left.value,
					},
				]"
			>
				<div :class="['grid', depth]" :style="{ '--columns': COLUMNS.length }">
					<span
						v-for="column in COLUMNS"
						:key="column.key"
						class="column-head sl-pin-top"
					>
						<span>{{ column.label }}</span>
						<SfButton
							v-if="column.key !== AT_REST.key"
							size="2xs"
							:aria-label="`Play ${column.label}`"
							@click="statesPlays.play(column.key)"
						>
							Play
						</SfButton>
					</span>
					<template v-for="row in ROWS" :key="row.key">
						<span class="row-head sl-pin-left">{{ row.label }}</span>
						<div
							v-for="column in COLUMNS"
							:key="column.key"
							class="cell"
							:data-cell="cellKey('states', row.key, column.key)"
						>
							<SampleCell
								:sample="row.sample"
								:column="column"
								:wearing="statesPlays.isOff(column.key) ? AT_REST : undefined"
								:extra="extra"
							/>
							<CellAnswer
								v-if="applies(row.sample, column)"
								:check="checkOf(cellKey('states', row.key, column.key))"
							/>
						</div>
					</template>
					<span class="corner sl-pin-top sl-pin-left" />
				</div>
			</div>
		</section>
	</SfPageShell>
</template>

<script setup lang="ts">
import SfButton from '#/components/ui/SfButton.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import { useScrollOverflow } from '#/composables/useScrollOverflow'
import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import type { NodeResult } from 'axe-core'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import CellAnswer, { type Answer, type CellCheck } from './CellAnswer'
import { useColumnPlays } from './columnPlays'
import { forceStates, type ForcedState } from './forceStates'
import SampleCell, { applies, type Column } from './SampleCell'
import { BOX_SAMPLE, ELEMENT_SAMPLES, MARKER_SAMPLES, type StateSample } from './themeStateSamples'

interface Row {
	key: string
	label: string
	sample: StateSample
}

const current = VOCABULARY.filter((entry) => !entry.deprecated)
const named = (prefix: string) =>
	current.filter(({ name }) => name.startsWith(prefix)).map(({ name }) => name)

const VARIANTS = current.filter(({ kind }) => kind === 'variant').map(({ name }) => name)
const LOUDNESSES = named('sf-loudness-')
const DEPTHS = named('sf-depth-')

// A state brings with it what a pointer or focus would: pressing is hovering too.
const FORCED_BY_STATE: Readonly<Record<string, readonly ForcedState[]>> = {
	':hover': ['hover'],
	':active': ['hover', 'active'],
	':focus-within': ['focus-within'],
}

// A sample with nothing on it: in Every state, where a play takes a column's look off to.
const AT_REST: Column = { key: 'rest', label: 'At rest', classes: [], forced: [], disabled: false }

// Every column: at rest, each state and context the vocabulary has, in its order, then keyboard
// focus, which has no class (it's `:focus-visible` alone).
const COLUMNS: readonly Column[] = [
	AT_REST,
	...current
		.filter(({ kind }) => kind === 'state' || kind === 'context')
		.map(({ name, pseudo }) => ({
			key: name,
			label: name,
			classes: [name],
			forced: (pseudo && FORCED_BY_STATE[pseudo]) || [],
			disabled: pseudo === ':disabled',
		})),
	{
		key: 'focus',
		label: 'Keyboard focus',
		classes: [],
		forced: ['focus-visible', 'focus-within'],
		disabled: false,
	},
]

const ROWS: readonly Row[] = [
	...Object.entries(MARKER_SAMPLES).map(([marker, sample]) => ({
		key: marker,
		label: marker,
		sample,
	})),
	...Object.entries(ELEMENT_SAMPLES).map(([tag, sample]) => ({
		key: tag,
		label: [tag, ...sample.classes].join('.'),
		sample,
	})),
	{ key: 'box', label: 'A box (sf-depth-1)', sample: BOX_SAMPLE },
]

// A cell's name: which grid, row and column it is. A pair's row is a column too.
type Grid = 'states' | 'pairs'
const cellKey = (grid: Grid, row: string, column: string) =>
	`${grid === 'pairs' ? 'pair:' : ''}${row}:${column}`
const isInColumn = (cell: string, grid: Grid, column: string) =>
	cell.startsWith('pair:') === (grid === 'pairs') && cell.endsWith(`:${column}`)

function together(a: Column, b: Column): Column {
	return {
		key: `${a.key}+${b.key}`,
		label: `${a.label} + ${b.label}`,
		classes: [...a.classes, ...b.classes],
		forced: [...new Set([...a.forced, ...b.forced])],
		disabled: a.disabled || b.disabled,
	}
}

const variant = ref('')
const loudness = ref('')
const depth = ref(DEPTHS[0] ?? '')
const pairRow = ref('')
const extra = computed(() => [variant.value, loudness.value].filter(Boolean))

const pairs = computed(() => {
	const row = ROWS.find(({ key }) => key === pairRow.value)
	return row ? { row, columns: COLUMNS } : null
})

const statesBox = ref<HTMLElement | null>(null)
const pairsBox = ref<HTMLElement | null>(null)
const statesOverflow = useScrollOverflow(statesBox)
const pairsOverflow = useScrollOverflow(pairsBox)

// Each cell's check since the last change: axe's answer, and which cells it has looked at (a cell
// with no text gets none), or is looking at now.
const answers = shallowRef(new Map<string, Answer>())
const checked = shallowRef(new Set<string>())
const checking = shallowRef(new Set<string>())
const measuring = ref('')

function checkOf(cell: string): CellCheck {
	if (checking.value.has(cell)) return 'checking'
	const answer = answers.value.get(cell)
	if (answer) return answer
	return checked.value.has(cell) ? 'no-text' : 'waiting'
}

// The worst answer first: a failure, then one axe couldn't tell, then a pass.
const rank = (answer: Answer) =>
	answer.kind === 'review' ? 1 : answer.ratio < answer.expected ? 0 : 2

function answerOf(node: NodeResult, kind: 'ratio' | 'review'): Answer {
	const check = [...node.any, ...node.all, ...node.none].find(({ id }) => id === 'color-contrast')
	const data = (check?.data ?? {}) as Partial<{
		contrastRatio: number
		expectedContrastRatio: string
		fgColor: string
		bgColor: string
	}>
	if (kind === 'review' || data.contrastRatio === undefined)
		return { kind: 'review', why: check?.message ?? node.failureSummary ?? 'axe couldn’t tell' }
	return {
		kind: 'ratio',
		ratio: data.contrastRatio,
		expected: Number.parseFloat(data.expectedContrastRatio ?? '4.5'),
		foreground: data.fgColor ?? '',
		background: data.bgColor ?? '',
	}
}

// Waits for fades to finish, so axe measures what the state settles on. A colour that finishes
// fading is inherited and starts its children's fades, so it waits until none are left; one that
// never ends (a spinner) isn't waited for.
async function settled(): Promise<void> {
	await nextTick()
	for (let round = 0; round < 20; round++) {
		const ending = document
			.getAnimations()
			.filter((animation) =>
				Number.isFinite(Number(animation.effect?.getComputedTiming().endTime)),
			)
		if (ending.length === 0) return
		await Promise.allSettled(ending.map((animation) => animation.finished))
		await new Promise(requestAnimationFrame)
	}
}

const boxes = () => [statesBox.value, pairsBox.value].filter((box) => box !== null)

// The cells wholly in view in their box: axe can't measure one scrolled out of a scroll area, nor
// the part of one under the pinned headings. The page's own scrolling it measures through.
function cellsInView(): HTMLElement[] {
	return boxes().flatMap((box) => {
		const frame = box.getBoundingClientRect()
		const left = box.querySelector('.row-head')?.getBoundingClientRect().right ?? frame.left
		const top = box.querySelector('.column-head')?.getBoundingClientRect().bottom ?? frame.top
		const right = frame.left + box.clientLeft + box.clientWidth
		const bottom = frame.top + box.clientTop + box.clientHeight
		return [...box.querySelectorAll<HTMLElement>('[data-cell]')].filter((cell) => {
			const rect = cell.getBoundingClientRect()
			return (
				rect.left >= left && rect.right <= right && rect.top >= top && rect.bottom <= bottom
			)
		})
	})
}

const keyOf = (cell: Element) => cell.getAttribute('data-cell') ?? ''

const scrolledTo = () =>
	boxes()
		.map((box) => `${box.scrollLeft},${box.scrollTop}`)
		.join(' ')

// One axe run at a time (it refuses a second mid-run); a change or a scroll meanwhile runs it again
// after. A change starts a new round: what was measured before it no longer holds.
let running = false
let again = false
let round = 0
async function measure(): Promise<void> {
	if (running) {
		again = true
		return
	}
	running = true
	try {
		const { default: axe } = await import('axe-core')
		do {
			again = false
			const startedIn = round
			await settled()
			const cells = cellsInView().filter((cell) => !checked.value.has(keyOf(cell)))
			if (cells.length === 0) continue
			const keys = cells.map(keyOf)
			const startedAt = scrolledTo()
			checking.value = new Set(keys)
			measuring.value = 'Measuring contrast…'
			const results = await axe.run(
				{
					include: cells,
					exclude: ['.cell-answer', '.cell-note', '.cant-apply'],
				},
				{
					runOnly: ['color-contrast'],
					elementRef: true,
					resultTypes: ['violations', 'incomplete', 'passes'],
				},
			)
			checking.value = new Set()
			// Scrolled meanwhile, axe measured where things were; those cells wait for the next run.
			if (startedIn !== round || startedAt !== scrolledTo()) continue
			const found = new Map(answers.value)
			const record = (nodes: readonly NodeResult[], kind: 'ratio' | 'review') => {
				for (const node of nodes) {
					const cell = (node.element as Element | undefined)
						?.closest('[data-cell]')
						?.getAttribute('data-cell')
					if (!cell) continue
					const answer = answerOf(node, kind)
					const before = found.get(cell)
					if (!before || rank(answer) < rank(before)) found.set(cell, answer)
				}
			}
			record(
				results.violations.flatMap(({ nodes }) => nodes),
				'ratio',
			)
			record(
				results.incomplete.flatMap(({ nodes }) => nodes),
				'review',
			)
			record(
				results.passes.flatMap(({ nodes }) => nodes),
				'ratio',
			)
			answers.value = found
			checked.value = new Set([...checked.value, ...keys])
		} while (again)
		measuring.value = ''
	} catch (error) {
		checking.value = new Set()
		measuring.value = `Contrast couldn’t be measured: ${error instanceof Error ? error.message : String(error)}`
	} finally {
		running = false
	}
}

// A column played: what was measured of its cells before it ended no longer holds (a run that
// started first may have measured them mid-play). Those out of view wait to be scrolled to again.
function playedIn(grid: Grid, column: string): void {
	round++
	const played = (cell: string) => isInColumn(cell, grid, column)
	answers.value = new Map([...answers.value].filter(([cell]) => !played(cell)))
	checked.value = new Set([...checked.value].filter((cell) => !played(cell)))
	void measure()
}
const statesPlays = useColumnPlays(settled, (column) => playedIn('states', column))
const pairPlays = useColumnPlays(settled, (column) => playedIn('pairs', column))

// Something that changes how cells are drawn: every cell is measured again, those in view now.
function changed(): void {
	round++
	answers.value = new Map()
	checked.value = new Set()
	void measure()
}

// Cells that come into view are measured once the box is still: a run takes seconds, and one
// started mid-scroll would be thrown away. A box or its grid changing size (a font arriving
// widens columns) brings cells into view too.
let stillTimer: ReturnType<typeof setTimeout> | undefined
function moved(): void {
	clearTimeout(stillTimer)
	stillTimer = setTimeout(() => void measure(), 200)
}
const resized = new ResizeObserver(moved)
watch(
	boxes,
	(now, before = []) => {
		for (const box of before) {
			box.removeEventListener('scroll', moved)
			resized.unobserve(box)
		}
		for (const box of now) {
			box.addEventListener('scroll', moved, { passive: true })
			resized.observe(box)
		}
	},
	{ flush: 'post' },
)

watch([variant, loudness, depth, pairRow], changed)

// Light or dark, and which themes are on, are classes on the page's root.
const rootClasses = new MutationObserver(changed)
let stopForcing: (() => void) | undefined
onMounted(() => {
	stopForcing = forceStates(changed)
	rootClasses.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
	changed()
})
onBeforeUnmount(() => {
	stopForcing?.()
	rootClasses.disconnect()
	resized.disconnect()
	clearTimeout(stillTimer)
	for (const box of boxes()) box.removeEventListener('scroll', moved)
})
</script>

<style scoped>
@layer ui {
	.pickers label {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	/* Its line's room is kept while it's empty: it comes and goes with each scroll, and would move
	   what's below from under a press. */
	.measuring {
		min-block-size: 1lh;
	}

	/* A grid scrolls both ways in its own box, as a spreadsheet does, so its headings stay pinned
	   while the page around it stays put. axe can't measure a cell scrolled out of a box, so the
	   page measures the cells in view (cellsInView). */
	.grid-box {
		max-block-size: 85dvh;
	}

	/* As wide as its columns, so the headings stay pinned across all of them. */
	.grid {
		display: grid;
		inline-size: max-content;
		grid-template-columns: max-content repeat(var(--columns), minmax(9rem, max-content));
		--gap: 0.75rem;
		gap: var(--gap);
		padding: var(--gap);
		align-items: start;
	}

	/* The headings draw on the grid's surface, so cells scroll out of sight under them: each fills
	   its row or column and the gap beside the cells. Row and column headings meet only in the
	   corner, which is pinned both ways, so it's drawn over both. */
	.column-head,
	.row-head,
	.corner {
		align-self: stretch;
		font-size: 0.75rem;
		font-weight: 600;
		background: inherit;
	}

	.column-head,
	.corner {
		padding-block-end: var(--gap);
		margin-block-end: calc(-1 * var(--gap));
	}

	.row-head,
	.corner {
		padding-inline-end: var(--gap);
		margin-inline-end: calc(-1 * var(--gap));
	}

	.corner {
		grid-area: 1 / 1;
	}

	/* A column's Play button sits under its name. */
	.column-head {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.25rem;
	}

	/* A context that places a box (an overlay, sticky) places it within its cell. */
	.cell {
		contain: layout;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.25rem;
		min-block-size: 2rem;
	}

	.cell-answer,
	.cell-note,
	.cant-apply {
		font-size: 0.7rem;
	}

	.cell-answer.fails {
		font-weight: 700;
	}
}
</style>
