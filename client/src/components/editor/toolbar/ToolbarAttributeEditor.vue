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
			<!-- Rows share one name column and one field column; when narrow, names go above. -->
			<div v-if="allRowCount" class="sl-split sl-align-y-start sl-collapse-xs sf-gap-xs">
				<ToolbarAttrRow
					v-for="row in classTokenRows"
					:key="row.key"
					:attr-key="row.key"
					:value="row.value"
					:spec-default="null"
					:options="row.options.map(({ name, label }) => ({ value: name, label }))"
					:is-at-default="false"
					:pending="justAddedKey === row.key"
					@update="onUpdate"
					@remove="onRemove"
				/>
				<ToolbarAttrRow
					v-for="row in attrRows"
					:key="row.key"
					:attr-key="row.key"
					:value="row.value"
					:spec-default="specAttrs[row.key]?.default ?? null"
					:options="propOptions[row.key]"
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
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import SfButton from '#/components/ui/SfButton.vue'
import { useToolbarNodeControl } from '#/composables/editor/useToolbarNodeControl'
import { useNodeClassTokens } from '#/config/editor/nodeClassTokens'
import type { EnumExtensionAttribute } from '#/editor/enumAttr'
import type { ToolbarItemContext } from '#/editor/extensions/floatingToolbar/types'
import { blockWearsIn, warningsOn, warningVariantOf } from '#/editor/extensions/pageWarnings'
import type { SettingFor } from '#/editor/settingFor'
import { getClassToken } from '#/utils/editor/classTokens'
import { filterNonDefaultAttrs } from '#/utils/editor/editorUtils'
import type { Editor, ExtensionAttribute } from '@tiptap/vue-3'
import { computed, nextTick, ref, watch } from 'vue'
import ToolbarAttrRow from './ToolbarAttrRow.vue'
import ToolbarPanelItem from './ToolbarPanelItem.vue'

const props = defineProps<{ editor: Editor; context: ToolbarItemContext; tooltip: string }>()

const { open, setOpen, blockPos, block, blockClass, updateBlockAttributes, updateBlockLook } =
	useToolbarNodeControl(props)
const explicitlyAdded = ref(new Set<string>())
const justAddedKey = ref<string | null>(null)

// Rows added but not filled in go whenever the panel closes, the toolbar moving on too.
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
	blockPos.value === null ? [] : blockWearsIn(props.editor)(block.value, blockPos.value),
)
const buttonName = computed(() => {
	const count = warnings.value.length
	if (!count) return props.tooltip
	return `${props.tooltip}: ${count} ${count === 1 ? 'warning' : 'warnings'}`
})

// The block's settings, less those that only others of its kind can have.
const specAttrs = computed(() => {
	const { type, attrs } = block.value
	const settings: (ExtensionAttribute & { attribute: Partial<SettingFor> })[] =
		props.editor.extensionManager.attributes
	const notItsOwn = new Set(
		settings
			.filter((entry) => entry.type === type.name && entry.attribute.isFor?.(attrs) === false)
			.map(({ name }) => name),
	)
	return Object.fromEntries(
		Object.entries(type.spec.attrs as Record<string, { default?: unknown }>).filter(
			([name]) => !notItsOwn.has(name),
		),
	)
})

const propOptions = computed(() => {
	const nodeName = block.value.type.name
	const attrs = props.editor.extensionManager.attributes as EnumExtensionAttribute[]
	return Object.fromEntries(
		attrs
			.filter((entry) => entry.type === nodeName && entry.attribute.options?.length)
			.map((entry) => [
				entry.name,
				entry.attribute.options!.map((value) => ({ value, label: String(value) })),
			]),
	)
})

const nonDefaultAttrs = computed(() => filterNonDefaultAttrs(block.value.attrs, specAttrs.value))

const attrRows = computed(() =>
	Object.keys(specAttrs.value)
		.filter((k) => k in nonDefaultAttrs.value || explicitlyAdded.value.has(k))
		.sort()
		.map((k) => {
			const specDefault = specAttrs.value[k]?.default ?? null
			const value = block.value.attrs[k] ?? specDefault
			return { key: k, value, isAtDefault: value === specDefault }
		}),
)

const addableKeys = computed(() =>
	Object.keys(specAttrs.value)
		.filter((k) => !(k in nonDefaultAttrs.value) && !explicitlyAdded.value.has(k))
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
	const spec = classTokenSpecs.value.find((s) => s.key === key)
	if (spec) {
		setClassRow(spec.prefix, value as string)
		return
	}
	updateBlockAttributes({ [key]: value })
}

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
