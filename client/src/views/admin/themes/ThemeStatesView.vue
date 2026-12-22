<template>
	<SfPageShell title="Theme states">
		<p class="sf-loudness-1">
			Everything a theme can draw, in every state, as the themes that are on draw it. Hover,
			pressed and focus are shown on many elements at once by changing this tab's copy of the
			stylesheet; nothing is saved. Contrast is axe-core's, for text only: lines, edges and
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
		<p class="sf-text-sm sf-loudness-1" aria-live="polite">{{ measuring }}</p>

		<section v-if="pairs" aria-labelledby="pairs-heading">
			<h2 id="pairs-heading" class="sf">{{ pairs.row.label }}: states together</h2>
			<div>
				<div
					ref="pairsGrid"
					:class="['grid', depth]"
					:style="{ '--columns': pairs.columns.length }"
				>
					<span class="corner" />
					<span v-for="column in pairs.columns" :key="column.key" class="column-head">
						{{ column.label }}
					</span>
					<template v-for="(rowColumn, i) in pairs.columns" :key="rowColumn.key">
						<span class="row-head">{{ rowColumn.label }}</span>
						<div
							v-for="(column, j) in pairs.columns"
							:key="column.key"
							class="cell"
							:data-cell="j > i ? `pair:${rowColumn.key}:${column.key}` : undefined"
						>
							<template v-if="j > i">
								<SampleCell
									:sample="pairs.row.sample"
									:column="together(rowColumn, column)"
									:extra="extra"
								/>
								<CellAnswer
									v-if="applies(pairs.row.sample, together(rowColumn, column))"
									:answer="answers.get(`pair:${rowColumn.key}:${column.key}`)"
								/>
							</template>
						</div>
					</template>
				</div>
			</div>
		</section>

		<section aria-labelledby="states-heading">
			<h2 id="states-heading" class="sf">Every state</h2>
			<div>
				<div
					ref="statesGrid"
					:class="['grid', depth]"
					:style="{ '--columns': COLUMNS.length }"
				>
					<span class="corner" />
					<span v-for="column in COLUMNS" :key="column.key" class="column-head">
						{{ column.label }}
					</span>
					<template v-for="row in ROWS" :key="row.key">
						<span class="row-head">{{ row.label }}</span>
						<div
							v-for="column in COLUMNS"
							:key="column.key"
							class="cell"
							:data-cell="`${row.key}:${column.key}`"
						>
							<SampleCell :sample="row.sample" :column="column" :extra="extra" />
							<CellAnswer
								v-if="applies(row.sample, column)"
								:answer="answers.get(`${row.key}:${column.key}`)"
							/>
						</div>
					</template>
				</div>
			</div>
		</section>
	</SfPageShell>
</template>

<script setup lang="ts">
import SfPageShell from '#/components/ui/SfPageShell.vue'
import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import type { NodeResult } from 'axe-core'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import CellAnswer, { type Answer } from './CellAnswer'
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

// Every column: at rest, each state and context the vocabulary has, in its order, then keyboard
// focus, which has no class (it's `:focus-visible` alone).
const COLUMNS: readonly Column[] = [
	{ key: 'rest', label: 'At rest', classes: [], forced: [], disabled: false },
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

const statesGrid = ref<HTMLElement>()
const pairsGrid = ref<HTMLElement>()
const answers = shallowRef(new Map<string, Answer>())
const measuring = ref('')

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

// One axe run at a time (it refuses a second mid-run); a change meanwhile runs it again after.
let running = false
let again = false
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
			measuring.value = 'Measuring contrast…'
			await settled()
			const include = [statesGrid.value, pairsGrid.value].filter((grid) => grid !== undefined)
			const results = await axe.run(
				{
					include,
					exclude: [
						'.cell-answer',
						'.cell-note',
						'.cant-apply',
						'.row-head',
						'.column-head',
					],
				},
				{
					runOnly: ['color-contrast'],
					elementRef: true,
					resultTypes: ['violations', 'incomplete', 'passes'],
				},
			)
			const found = new Map<string, Answer>()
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
		} while (again)
		measuring.value = ''
	} catch (error) {
		measuring.value = `Contrast couldn’t be measured: ${error instanceof Error ? error.message : String(error)}`
	} finally {
		running = false
	}
}

watch([variant, loudness, depth, pairRow], () => void measure())

// Light or dark, and which themes are on, are classes on the page's root.
const rootClasses = new MutationObserver(() => void measure())
let stopForcing: (() => void) | undefined
onMounted(() => {
	stopForcing = forceStates(() => void measure())
	rootClasses.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
	void measure()
})
onBeforeUnmount(() => {
	stopForcing?.()
	rootClasses.disconnect()
})
</script>

<style scoped>
@layer ui {
	.pickers label {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	/* No scroll box of its own: axe can't measure a cell scrolled out of one, so the page itself
	   scrolls sideways. */
	.grid {
		display: grid;
		grid-template-columns: max-content repeat(var(--columns), minmax(9rem, max-content));
		gap: 0.75rem;
		padding: 0.75rem;
		align-items: start;
	}

	.column-head,
	.row-head,
	.corner {
		position: sticky;
		font-size: 0.75rem;
		font-weight: 600;
		background: inherit;
	}

	.column-head {
		inset-block-start: 0;
		z-index: 1;
	}

	.row-head {
		inset-inline-start: 0;
		z-index: 1;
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
