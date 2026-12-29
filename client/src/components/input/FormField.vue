<template>
	<div class="sl-stack" :class="isHeading ? 'sf-gap-sm' : 'sf-gap-2xs'">
		<h2 v-if="isHeading" :id="`${id}-label`" class="sf-heading-3">{{ label }}</h2>
		<label v-else :id="`${id}-label`" :for="id" class="sf-text-sm">{{ label }}</label>
		<p v-if="help" :id="`${id}-help`" class="sf-text-sm sf-loudness-1">{{ help }}</p>
		<slot :control="control" />
		<!-- pre-line: it can be several lines, one for each place. -->
		<p
			v-if="problem"
			:id="`${id}-problem`"
			class="sf-text-sm sf-variant-danger"
			style="white-space: pre-line"
		>
			{{ problem }}
		</p>
	</div>
</template>

<script setup lang="ts">
import type { ControlAttributes } from '#/components/input/controlAttributes'
import { computed, useId } from 'vue'

// A field of a form: its label, its help and what's wrong with what's in it, round the control in its
// slot, which takes `control` with `v-bind`. When it's wrong is the form's to say, and to announce: the
// message may change with each key, so it isn't read out by itself.
const {
	label,
	help,
	problem = null,
	isHeading = false,
	id = useId(),
} = defineProps<{
	label: string
	help?: string
	/** What's wrong with what's in it, which marks it until there's nothing. */
	problem?: string | null
	/** The field is a section of the page by itself, so its label is the section's heading. */
	isHeading?: boolean
	/** The control's id; the label's is this and `-label`. */
	id?: string
}>()

const control = computed<ControlAttributes>(() => {
	const describedBy = [help && `${id}-help`, problem && `${id}-problem`].filter(Boolean).join(' ')
	return {
		id,
		class: problem === null ? '' : 'sf-is-error',
		'aria-labelledby': `${id}-label`,
		...(describedBy && { 'aria-describedby': describedBy }),
		...(problem !== null && { 'aria-invalid': 'true' }),
	}
})
</script>
