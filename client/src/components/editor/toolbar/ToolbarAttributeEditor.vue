<template>
	<ToolbarPanelItem
		icon="tune"
		:tooltip="buttonName"
		:variant="warningVariant"
		:open="open"
		align="end"
		max-height="400px"
		@update:open="setOpen"
	>
		<div class="attr-content sl-stack sf-gap-2xs">
			<!-- The block's warnings, above the rows where most are fixed: each a box in its type's
				colour, as the button and the block's line show it. The boxes set them apart, so no
				divider. -->
			<template v-if="warnings.length">
				<!-- Two can read the same (a unit used twice in a style): only text, keyed by place. -->
				<p
					v-for="(warning, i) in warnings"
					:key="i"
					class="sf sf-depth-1 sf-loudness-2 sf-text-xs sf-size-xs"
					:class="`sf-variant-${warningVariantOf([warning])}`"
				>
					<!-- Named: which type it is shows only in the icon and the box's colour. -->
					<MaterialIcon :label="warning.type === 'problem' ? 'Problem' : 'Suggestion'">{{
						warning.type === 'problem' ? 'warning' : 'lightbulb'
					}}</MaterialIcon>
					{{ warning.message }}
					<span class="sf-loudness-1">({{ warning.rule }})</span>
				</p>
				<!-- A warning may name a class the block wears by itself, which no row shows. -->
				<p v-if="ownClasses.length" class="attr-note sf-loudness-1 sf-text-xs sf-size-2xs">
					Comes with this block: {{ ownClasses.join(' ') }}
				</p>
			</template>
			<!-- Rows share one name column and one field column; when narrow, names go above. An
			     attribute's row is its block's: another block's starts afresh, with an Undo of its own. -->
			<div v-if="allRowCount" class="sl-split sl-align-y-start sl-collapse-xs sf-gap-xs">
				<ToolbarAttrRow
					v-for="row in classTokenRows"
					:key="row.key"
					:attr-key="row.key"
					:value="row.value"
					:spec-default="null"
					:control="{
						is: 'choice',
						options: row.options.map(({ name, label }) => ({ value: name, label })),
					}"
					:is-at-default="false"
					:pending="justAddedKey === row.key"
					@update="onUpdate"
					@remove="onRemove"
				/>
				<ToolbarAttrRow
					v-for="row in attrRows"
					:key="`${blockPos} ${row.key}`"
					:attr-key="row.key"
					:value="row.value"
					:spec-default="row.default"
					:control="row.control"
					:is-at-default="row.isAtDefault"
					:pending="justAddedKey === row.key"
					@update="onUpdate"
					@remove="onRemove"
				/>
			</div>

			<div
				v-if="!allRowCount && !allAddableCount"
				class="attr-empty sf-loudness-1 sf-size-2xs"
			>
				No attributes set
			</div>

			<template v-if="allAddableCount">
				<hr v-if="allRowCount" class="sf" />
				<SfButton
					v-for="key in classAddableKeys"
					:key="key"
					class="attr-add-btn sf-is-contained"
					size="2xs"
					:loudness="1"
					@mousedown.prevent
					@click="startAdd(key)"
				>
					<MaterialIcon label="Add">add</MaterialIcon>
					{{ key }}
				</SfButton>
				<SfButton
					v-for="key in addableKeys"
					:key="key"
					class="attr-add-btn sf-is-contained"
					size="2xs"
					:loudness="1"
					@mousedown.prevent
					@click="startAdd(key)"
				>
					<MaterialIcon label="Add">add</MaterialIcon>
					{{ key }}
				</SfButton>
			</template>
		</div>
	</ToolbarPanelItem>
</template>

<script setup lang="ts">
import { ownDefault, settingAsWritten, settingsOf } from '#/componentSettings/keptSettings'
import { settingToKeep } from '#/componentSettings/settingAttributes'
import { controlFor } from '#/componentSettings/settingControl'
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import SfButton from '#/components/ui/SfButton.vue'
import { useToolbarNodeControl } from '#/composables/editor/useToolbarNodeControl'
import { useNodeClassTokens } from '#/config/editor/nodeClassTokens'
import type { EnumExtensionAttribute } from '#/editor/enumAttr'
import type { ToolbarItemContext } from '#/editor/extensions/floatingToolbar/types'
import { blockWearsIn, warningsOn, warningVariantOf } from '#/editor/extensions/pageWarnings'
import { getClassToken } from '#/utils/editor/classTokens'
import { filterNonDefaultAttrs } from '#/utils/editor/editorUtils'
import { faultsIn, type DataSchema, type WholeSchema } from '@sitefreq/shared/dataSchema'
import type { Editor } from '@tiptap/vue-3'
import { computed, nextTick, ref, watch } from 'vue'
import ToolbarAttrRow, { type RowControl } from './ToolbarAttrRow.vue'
import ToolbarPanelItem from './ToolbarPanelItem.vue'

const props = defineProps<{ editor: Editor; context: ToolbarItemContext; tooltip: string }>()

const { open, setOpen, blockPos, block, blockClass, updateBlockAttributes, updateBlockLook } =
	useToolbarNodeControl(props)
const explicitlyAdded = ref(new Set<string>())
const justAddedKey = ref<string | null>(null)

// Rows with nothing set go whenever the panel closes, the toolbar moving on too.
watch(open, (isOpen) => {
	if (isOpen) return
	explicitlyAdded.value = new Set()
	justAddedKey.value = null
})

const warnings = computed(() =>
	blockPos.value === null ? [] : warningsOn(props.editor.state, blockPos.value),
)
const warningVariant = computed(() => warningVariantOf(warnings.value))
const ownClasses = computed(() =>
	blockPos.value === null ? [] : blockWearsIn(props.editor)(block.value, blockPos.value).classes,
)
const buttonName = computed(() => {
	const count = warnings.value.length
	if (!count) return props.tooltip
	return `${props.tooltip}: ${count} ${count === 1 ? 'warning' : 'warnings'}`
})

const specAttrs = computed(
	() => block.value.type.spec.attrs as Record<string, { default?: unknown }>,
)

// What a component block's settings take: none for a built-in block.
const component = computed(
	() =>
		props.editor.storage.componentBlocks.components.find(
			({ uuid }) => uuid === block.value.type.name,
		)?.component,
)
const settings = computed(() => (component.value ? settingsOf(component.value) : {}))

interface AttrRow {
	key: string
	value: unknown
	default: unknown
	isAtDefault: boolean
	control: RowControl
}

const defaultOf = (key: string) => component.value && ownDefault(component.value, key)

// A setting is shown as it's written, or else its component's own default.
const settingRow = (key: string, takes: DataSchema): AttrRow => {
	const written: unknown = block.value.attrs[key] ?? null
	const own = defaultOf(key) ?? null
	const shown = written === null ? own : settingAsWritten(written)
	const control = controlFor(takes, shown)
	return {
		key,
		value: shown,
		default: own,
		isAtDefault: shown === own && own !== null,
		control:
			control.is === 'choice'
				? {
						is: 'choice',
						options: control.values.map((value) => ({ value, label: value })),
					}
				: control,
	}
}

const builtInRow = (key: string): AttrRow => {
	const specDefault = specAttrs.value[key]?.default ?? null
	const value: unknown = block.value.attrs[key] ?? specDefault
	const attrs = props.editor.extensionManager.attributes as EnumExtensionAttribute[]
	const choices = attrs.find(({ type, name }) => type === block.value.type.name && name === key)
		?.attribute.options
	return {
		key,
		value,
		default: specDefault,
		isAtDefault: value === specDefault,
		control: choices?.length
			? { is: 'choice', options: choices.map((one) => ({ value: one, label: String(one) })) }
			: typeof specDefault === 'boolean'
				? { is: 'yes or no' }
				: typeof specDefault === 'number'
					? { is: 'number' }
					: { is: 'text' },
	}
}

// Empty text is a value of a setting's; of any other attribute it's none.
const setKeys = computed(() => {
	const nonDefault = filterNonDefaultAttrs(block.value.attrs, specAttrs.value)
	return new Set(
		Object.keys(specAttrs.value).filter((key) =>
			component.value && key in settings.value
				? settingToKeep(component.value, key, block.value.attrs[key]) !== null
				: key in nonDefault,
		),
	)
})

const attrRows = computed(() =>
	Object.keys(specAttrs.value)
		.filter((key) => setKeys.value.has(key) || explicitlyAdded.value.has(key))
		.sort()
		.map((key) => {
			const setting = settings.value[key]
			return setting ? settingRow(key, setting.takes) : builtInRow(key)
		}),
)

const addableKeys = computed(() =>
	Object.keys(specAttrs.value)
		.filter((k) => !setKeys.value.has(k) && !explicitlyAdded.value.has(k))
		.sort(),
)

const { specs: nodeClassTokens } = useNodeClassTokens()
const classTokenSpecs = computed(() => nodeClassTokens.value[block.value.type.name] ?? [])

const classTokenRows = computed(() =>
	classTokenSpecs.value
		.map((spec) => {
			const value = getClassToken(blockClass.value, spec.prefix)
			return { key: spec.key, prefix: spec.prefix, value, options: spec.options(value) }
		})
		.filter((r) => r.value !== null || explicitlyAdded.value.has(r.key)),
)

const classAddableKeys = computed(() =>
	classTokenSpecs.value
		.filter(
			(spec) =>
				getClassToken(blockClass.value, spec.prefix) === null
				&& !explicitlyAdded.value.has(spec.key),
		)
		.map((spec) => spec.key),
)

const allRowCount = computed(() => attrRows.value.length + classTokenRows.value.length)
const allAddableCount = computed(() => addableKeys.value.length + classAddableKeys.value.length)

const setClassRow = (prefix: string, value: string | null) =>
	updateBlockLook({
		replacing: (name) => name.startsWith(prefix),
		classes: value === null ? [] : [prefix + value],
	})

const onUpdate = (key: string, value: unknown) => {
	// Its row stays until the panel closes, emptied or back at its default.
	explicitlyAdded.value = new Set([...explicitlyAdded.value, key])
	const spec = classTokenSpecs.value.find((s) => s.key === key)
	if (spec) {
		setClassRow(spec.prefix, value as string)
		return
	}
	const setting = settings.value[key]
	updateBlockAttributes({
		[key]: setting
			? settingToWrite(key, setting.takes, value)
			: // An emptied number box.
				Number.isNaN(value)
				? 0
				: value,
	})
}

// A box emptied where nothing isn't a value leaves it not set.
const settingToWrite = (key: string, takes: WholeSchema, value: unknown) =>
	!component.value || Number.isNaN(value) || (value === '' && faultsIn(takes, '').length)
		? null
		: settingToKeep(component.value, key, value)

const onRemove = (key: string) => {
	explicitlyAdded.value = new Set([...explicitlyAdded.value].filter((k) => k !== key))
	const spec = classTokenSpecs.value.find((s) => s.key === key)
	if (spec) {
		setClassRow(spec.prefix, null)
		return
	}
	updateBlockAttributes({ [key]: block.value.type.spec.attrs?.[key]?.default ?? null })
}

const startAdd = (key: string) => {
	explicitlyAdded.value = new Set([...explicitlyAdded.value, key])
	justAddedKey.value = key
	// Nothing is written until a value is picked: a class row starts blank, the block keeping the
	// theme's look, and a setting at its default.
	nextTick(() => {
		justAddedKey.value = null
	})
}
</script>

<style scoped>
@layer ui {
	.attr-content {
		min-width: 300px;
		max-width: calc(100vw - 8px);
	}

	/* The stack makes rows full width; contents sit on the left and long names wrap. */
	.attr-add-btn {
		justify-content: start;
		white-space: normal;
	}

	.attr-empty {
		padding: var(--sf-padding);
		text-align: center;
	}

	/* On the rows' line: the same padding as theirs. */
	.attr-note {
		padding-inline: var(--sf-padding);
	}
}
</style>
