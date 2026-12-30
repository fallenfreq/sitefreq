<template>
	<div class="sl-stack sf-gap-xs">
		<label :for="`${id}-description`">Describe it, for people who can't see it</label>
		<SfTextField
			:id="`${id}-description`"
			v-model="description"
			type="text"
			maxlength="1000"
			placeholder="Two loaves on a table by a window"
			:disabled="isDecoration"
		/>
		<label class="sl-cluster sl-squeeze sf-gap-xs">
			<input v-model="isDecoration" type="checkbox" class="sf" />
			It's only decoration
		</label>
	</div>
</template>

<script setup lang="ts">
import SfTextField from '#/components/ui/SfTextField.vue'
import { useId } from 'vue'

// A picture's description, or that it needs none, as the box adding one and the toolbar ask for it.
const id = useId()
const description = defineModel<string>('description', { required: true })
const isDecoration = defineModel<boolean>('isDecoration', { required: true })
</script>
