<template>
	<CodeBox
		ref="box"
		v-model="code"
		:language="language"
		:attributes="attributes"
		:problems-in="problemsIn"
		is-bare
	/>
</template>

<script setup lang="ts">
import type { ControlAttributes } from '#/components/input/controlAttributes'
import type { languages } from '#/config/editor/lowlight'
import type { CodeProblem } from '#/editor/extensions/codeProblems'
import { computed, useTemplateRef } from 'vue'
import CodeBox from './CodeBox.vue'

// Code as a field: the part typed in is the field, as an input is, so the browser does the rest.
// `hljs` is the code colouring's own class, for its background and text colour.
const code = defineModel<string>({ required: true })
const { control } = defineProps<{
	language: keyof typeof languages
	/** Its attributes: what a form's field gives its control (FormField.vue), or its own. */
	control: ControlAttributes
	/** What's wrong in it, marked where it is once typing stops. */
	problemsIn?: (code: string) => readonly CodeProblem[]
}>()

const attributes = computed(() => ({
	...control,
	class: `sf-field sf-code-block hljs ${control['class'] ?? ''}`,
}))
const box = useTemplateRef('box')
defineExpose({ focus: () => box.value?.focus() })
</script>
