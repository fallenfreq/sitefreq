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
				v-else-if="options"
				:id="controlId"
				class="attr-input sf sf-field sf-size-2xs"
				:value="String(options.findIndex((option) => option.value === value))"
				@change="
					emit(
						'update',
						attrKey,
						options[Number(($event.target as HTMLSelectElement).value)]?.value,
					)
				"
			>
				<!-- Nothing picked yet: blank, and not offered. -->
				<option
					v-if="!options.some((option) => option.value === value)"
					value="-1"
					disabled
					hidden
				/>
				<option
					v-for="(option, i) in options"
					:key="String(option.value)"
					:value="String(i)"
				>
					{{ option.label }}{{ option.value === specDefault ? ' (default)' : '' }}
				</option>
			</select>
			<input
				v-else-if="typeof specDefault === 'boolean'"
				:id="controlId"
				ref="inputEl"
				type="checkbox"
				class="attr-checkbox sf"
				:checked="!!value"
				@change="emit('update', attrKey, ($event.target as HTMLInputElement).checked)"
			/>
			<input
				v-else-if="typeof specDefault === 'number'"
				:id="controlId"
				ref="inputEl"
				type="number"
				class="attr-input sf sf-field sf-size-2xs"
				:value="value as number"
				@change="
					emit('update', attrKey, ($event.target as HTMLInputElement).valueAsNumber || 0)
				"
				@keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
			/>
			<input
				v-else
				:id="controlId"
				ref="inputEl"
				type="text"
				class="attr-input sf sf-field sf-size-2xs"
				:value="value as string"
				@input="onTyped(($event.target as HTMLInputElement).value)"
				@keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
			/>

			<span v-if="isAtDefault" class="attr-default-badge sf-loudness-1">default</span>

			<ToolbarButton :tooltip="`Remove ${attrKey}`" icon="close" @click="onRemove" />
		</div>
	</div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, useId } from 'vue'
import StyleAttrEditor from './StyleAttrEditor.vue'
import ToolbarButton from './ToolbarButton.vue'

const props = defineProps<{
	attrKey: string
	value: unknown
	specDefault: unknown
	/** The row's choices, each with how it's said (a deprecated token is marked). */
	options?: readonly { value: unknown; label: string }[] | undefined
	isAtDefault?: boolean
	pending?: boolean
}>()

const emit = defineEmits<{
	update: [key: string, value: unknown]
	remove: [key: string]
}>()

const controlId = useId()
const inputEl = ref<HTMLElement | null>(null)

// What's typed is written once typing stops, or as it's left; removed, what's waiting goes with it.
let waiting: { typed: string; timer: ReturnType<typeof setTimeout> } | undefined
const takeWaiting = () => {
	const typed = waiting?.typed
	clearTimeout(waiting?.timer)
	waiting = undefined
	return typed
}
const writeTyped = () => {
	const typed = takeWaiting()
	if (typed !== undefined) emit('update', props.attrKey, typed)
}
const onTyped = (typed: string) => {
	takeWaiting()
	if (typed === (props.value ?? '')) return
	waiting = { typed, timer: setTimeout(writeTyped, 600) }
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

	.attr-default-badge {
		flex-shrink: 0;
		white-space: nowrap;
	}
}
</style>
