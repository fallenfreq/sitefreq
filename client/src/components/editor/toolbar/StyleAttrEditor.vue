<template>
	<div class="style-attr-editor-root sl-stack sf-gap-2xs">
		<CodeField
			v-model="text"
			language="css"
			size="xs"
			:control="control"
			:problems-in="styleProblems"
		/>
		<p v-if="problem" :id="problemId" class="sf-text-xs sf-variant-danger">{{ problem }}</p>
	</div>
</template>

<script setup lang="ts">
import CodeField from '#/components/editor/CodeField.vue'
import { styleProblems } from '#/utils/editor/styleProblems'
import { computed, ref, useId, watch } from 'vue'

const props = defineProps<{ value: string }>()
const emit = defineEmits<{ typed: [value: string] }>()

// The row writes what's typed to the block; what the block has comes back here.
const text = ref(props.value)
watch(text, (typed) => emit('typed', typed))
watch(
	() => props.value,
	(value) => {
		text.value = value
	},
)
// The first thing wrong with what the block has, in words under the box as well as marked in it.
const problem = computed(() => styleProblems(props.value)[0]?.message)
const problemId = useId()
const control = computed(() => ({
	'aria-label': 'Style',
	...(problem.value && { 'aria-describedby': problemId }),
}))
</script>

<style scoped>
@layer ui {
	.style-attr-editor-root {
		flex: 1;
		min-width: 0;
	}
}
</style>
