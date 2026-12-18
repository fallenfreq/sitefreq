<template>
	<div class="toolbar-reveal">
		<ToolbarButton :tooltip="tooltip" :icon="iconName" @click="toggle" />
		<template v-if="revealed">
			<input
				ref="inputEl"
				v-model="localUrl"
				type="url"
				class="toolbar-url-input sf sf-field sf-size-xs sf-text-xs"
				:aria-label="tooltip"
				:placeholder="placeholder ?? 'https://'"
				@keydown.enter.prevent="apply"
				@keydown.escape.prevent="collapse"
			/>
			<ToolbarButton tooltip="Apply" icon="check" @click="apply" />
			<ToolbarButton v-if="onRemove" tooltip="Remove link" icon="link_off" @click="remove" />
		</template>
	</div>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import ToolbarButton from './ToolbarButton.vue'

const props = defineProps<{
	iconName: string
	tooltip: string
	placeholder?: string
	initialUrl: string
	onApply: (url: string) => void
	onRemove?: (() => void) | undefined
	autoReveal?: boolean
}>()

const revealed = ref(false)
const localUrl = ref(props.initialUrl)
const inputEl = ref<HTMLInputElement | null>(null)

watch(
	() => props.initialUrl,
	(newUrl) => {
		localUrl.value = newUrl
		revealed.value = props.autoReveal ? !!newUrl : false
	},
)

const toggle = async () => {
	if (revealed.value) {
		collapse()
	} else {
		localUrl.value = props.initialUrl
		revealed.value = true
		await nextTick()
		inputEl.value?.focus()
	}
}

const apply = () => {
	if (localUrl.value) {
		props.onApply(localUrl.value)
	}
	collapse()
}

const collapse = () => {
	revealed.value = false
}

const remove = () => {
	props.onRemove?.()
	collapse()
}
</script>

<style scoped>
@layer ui {
	/* Dissolves into the toolbar row so input + buttons flow inline. */
	.toolbar-reveal {
		display: contents;
	}

	/* Structural only — chrome (bg, colour, border, radius, padding, focus)
	   comes from `sf sf-field sf-size-xs sf-text-xs` on the input. */
	.toolbar-url-input {
		width: 180px;
	}
}
</style>
