<template>
	<div class="attr-row sl-row sl-align-y-center sf-text-xs sf-size-2xs">
		<!-- The style editor isn't a form control a label can point at. -->
		<span v-if="attrKey === 'style'" class="sf-loudness-1">{{ attrKey }}</span>
		<label v-else :for="controlId" class="sf-loudness-1">{{ attrKey }}</label>

		<!-- One cell: the control and its buttons stay together in the field column. Left, what's
		     typed is written at once, before the toolbar can move on to another block. -->
		<div class="attr-field" @focusout="writeTyped">
			<StyleAttrEditor
				v-if="attrKey === 'style'"
				:value="(value as string) ?? ''"
				@typed="onTyped"
			/>
			<select
				v-else-if="shownIn.is === 'choice'"
				:id="controlId"
				class="attr-input sf sf-field sf-size-2xs"
				:value="String(shownIn.options.findIndex((option) => option.value === value))"
				@change="
					emit(
						'update',
						attrKey,
						shownIn.options[Number(($event.target as HTMLSelectElement).value)]?.value,
					)
				"
			>
				<!-- Nothing picked yet: blank, and not offered. -->
				<option
					v-if="!shownIn.options.some((option) => option.value === value)"
					value="-1"
					disabled
					hidden
				/>
				<option
					v-for="(option, i) in shownIn.options"
					:key="String(option.value)"
					:value="String(i)"
				>
					{{ option.label }}{{ option.value === specDefault ? ' (default)' : '' }}
				</option>
			</select>
			<input
				v-else-if="shownIn.is === 'yes or no'"
				:id="controlId"
				ref="inputEl"
				type="checkbox"
				class="attr-checkbox sf"
				:checked="value === true || value === 'true'"
				@change="emit('update', attrKey, ($event.target as HTMLInputElement).checked)"
			/>
			<input
				v-else-if="shownIn.is === 'number'"
				:id="controlId"
				ref="inputEl"
				type="number"
				class="attr-input sf sf-field sf-size-2xs"
				:value="value as number"
				@change="emit('update', attrKey, ($event.target as HTMLInputElement).valueAsNumber)"
				@keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
			/>
			<CodeField
				v-else-if="shownIn.is === 'json'"
				ref="inputEl"
				class="attr-input"
				language="json"
				size="xs"
				:control="{ id: controlId, 'aria-label': attrKey }"
				:model-value="String(shown ?? '')"
				@update:model-value="onTyped"
			/>
			<SfTextField
				v-else
				:id="controlId"
				ref="inputEl"
				type="text"
				class="attr-input sf-size-2xs"
				:model-value="String(shown ?? '')"
				@update:model-value="onTyped"
				@keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
			/>

			<span v-if="isAtDefault" class="attr-default-badge sf-loudness-1">default</span>

			<ToolbarButton :tooltip="`Remove ${attrKey}`" icon="close" @click="onRemove" />
		</div>
	</div>
</template>

<script lang="ts">
/** What a row's value is shown in; a choice has how each is said (a deprecated token is marked). */
export type RowControl =
	| { is: 'choice'; options: readonly { value: unknown; label: string }[] }
	| { is: 'number' | 'yes or no' | 'text' | 'json' }
</script>

<script setup lang="ts">
import SfTextField from '#/components/ui/SfTextField.vue'
import { computed, onMounted, onUnmounted, ref, shallowRef, useId } from 'vue'
import CodeField from '../CodeField.vue'
import StyleAttrEditor from './StyleAttrEditor.vue'
import ToolbarButton from './ToolbarButton.vue'

const props = defineProps<{
	attrKey: string
	value: unknown
	specDefault: unknown
	/** What its value is shown in. */
	control: RowControl
	isAtDefault?: boolean
	pending?: boolean
}>()

const emit = defineEmits<{
	update: [key: string, value: unknown]
	remove: [key: string]
}>()

// Picked as the row appears, so it never changes under someone's hands; its choices are kept up to date.
const picked = props.control
const shownIn = computed(() => (props.control.is === picked.is ? props.control : picked))

const controlId = useId()
const inputEl = ref<{ focus: () => void } | null>(null)

// What's typed is written once typing stops, or as it's left; removed, what's waiting goes with it.
const waiting = shallowRef<{ typed: string; timer: ReturnType<typeof setTimeout> }>()
const shown = computed(() => waiting.value?.typed ?? props.value)
const takeWaiting = () => {
	const typed = waiting.value?.typed
	clearTimeout(waiting.value?.timer)
	waiting.value = undefined
	return typed
}
const writeTyped = () => {
	const typed = takeWaiting()
	if (typed !== undefined) emit('update', props.attrKey, typed)
}
const onTyped = (typed: string) => {
	takeWaiting()
	if (typed === (props.value ?? '')) return
	waiting.value = { typed, timer: setTimeout(writeTyped, 600) }
}
const onRemove = () => {
	takeWaiting()
	emit('remove', props.attrKey)
}

onMounted(() => {
	if (props.pending) inputEl.value?.focus()
})

onUnmounted(writeTyped)
</script>

<style scoped>
@layer ui {
	.attr-row {
		/* In by the size's padding, as a box of that size holds its content. A button's text may
		   sit further in: that's the theme's. */
		padding-inline: var(--sf-padding);
	}

	.attr-field {
		display: flex;
		align-items: center;
		gap: var(--sf-gap, var(--sf-spacing-2xs));
		min-width: 0;
	}

	.attr-input {
		flex: 1;
		min-width: 0;
	}

	.attr-checkbox {
		flex-shrink: 0;
	}

	/* Code stays short here, as the panel scrolls too: full screen has room for more. */
	.attr-field :deep(.code-field) {
		max-block-size: 150px;
	}

	.attr-default-badge {
		flex-shrink: 0;
		white-space: nowrap;
	}
}
</style>
