<template>
	<CodeBox
		v-model="editorStore.code"
		class="page-content"
		language="html"
		:attributes="ATTRIBUTES"
		:extensions="[ScrollClearOfEditorTopBar]"
		@created="editorStore.codeViewOpened"
	/>
</template>

<script setup lang="ts">
import CodeBox from '#/components/editor/CodeBox.vue'
import { ScrollClearOfEditorTopBar } from '#/editor/extensions/scrollClearOfEditorTopBar'
import { PAGE_DOCUMENT } from '#/editor/pageDocument'
import { useEditorStore } from '#/stores/editorStore'

// The page as code, in an editor of its own, so Undo here undoes only the code and the page keeps its
// own. It opens with the store's `code` and the cursor where the page's was (`codeViewOpened`), taking
// the keys, and keeps `code` up to date. Its box sits as the page's does (slLayout.ts).
const editorStore = useEditorStore()
const ATTRIBUTES = { 'aria-label': 'Code view', class: PAGE_DOCUMENT }
</script>
