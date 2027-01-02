<template>
	<div class="sl-stack sf-size-md">
		<SettingForm v-if="isOpen && save" :save="save" @close="close"><slot /></SettingForm>
		<div
			v-else
			class="sl-split sl-align-y-center sf-gap-md"
			style="--sl-template: minmax(0, 1fr) auto"
		>
			<div
				class="sl-columns sl-collapse-sm sf-gap-2xs"
				style="--sl-cols: 8rem minmax(0, 1fr)"
			>
				<span :id="labelId" class="sf-loudness-1">{{ label }}</span>
				<div class="setting-value sl-stack sf-gap-none">
					<span>{{ value }}</span>
					<span v-if="detail || $slots['detail']" class="sf-text-sm sf-loudness-1">
						<slot name="detail">{{ detail }}</slot>
					</span>
				</div>
			</div>
			<SfButton
				v-if="save"
				ref="opener"
				:loudness="1"
				variant="primary"
				size="2xs"
				:aria-describedby="labelId"
				@click="open"
				>{{ buttonLabel }}</SfButton
			>
		</div>
	</div>
</template>

<script setup lang="ts">
import SettingForm from '#/components/admin/SettingForm.vue'
import SfButton from '#/components/ui/SfButton.vue'
import { useSettingForm } from '#/composables/useSettingForm'
import { useId, useTemplateRef } from 'vue'

// A setting as it is, with a button that opens the boxes to change it, in its slot; without `save`,
// one the page can't change. Its detail is text, or the `detail` slot's when it holds more (a link).
const { buttonLabel = 'Change' } = defineProps<{
	label: string
	value: string
	detail?: string
	save?: () => Promise<void>
	/** What its button says. */
	buttonLabel?: string
}>()
/** Its boxes are opening: they take what's saved. */
const emit = defineEmits<{ open: [] }>()
defineSlots<{
	/** The boxes that change it. */
	default?(): unknown
	detail?(): unknown
}>()

const labelId = useId()
const { isOpen, open: openForm, close } = useSettingForm(useTemplateRef('opener'))
function open() {
	emit('open')
	openForm()
}
</script>

<style scoped>
@layer ui {
	/* An address can be longer than a phone is wide. */
	.setting-value {
		overflow-wrap: anywhere;
	}
}
</style>
