<template>
	<CodeBox
		v-model="editorStore.code"
		class="page-content"
		language="html"
		:size="isSmall ? 'lg' : 'xl'"
		:reaches-edges="isSmall"
		:attributes="ATTRIBUTES"
		:problems-in="problemsIn"
		:extensions="EXTENSIONS"
		@created="editorStore.codeViewOpened"
	/>
</template>

<script setup lang="ts">
import { settingFaultsIn } from '#/componentSettings/settingWarnings'
import CodeBox from '#/components/editor/CodeBox.vue'
import { useCollapseBreakpoint } from '#/composables/useCollapseBreakpoint'
import { usePageComponents } from '#/config/editor/pageComponents'
import { codeViewProblems } from '#/editor/codeViewProblems'
import { ScrollClearOfEditorTopBar } from '#/editor/extensions/scrollClearOfEditorTopBar'
import { PAGE_DOCUMENT } from '#/editor/pageDocument'
import { useAllSiteData } from '#/siteData/siteData'
import { useEditorStore } from '#/stores/editorStore'

// The page as code, in an editor of its own, so Undo here undoes only the code and the page keeps its
// own. It opens with the store's `code` and the cursor where the page's was (`codeViewOpened`), taking
// the keys, and keeps `code` up to date. Its box sits as the page's does (slLayout.ts).
const editorStore = useEditorStore()
// On a small screen its margins and padding would take a third of the width.
const { isBelowThreshold: isSmall } = useCollapseBreakpoint('sm')
// The cursor stays clear of the line numbers, which are in front of code scrolled along.
const EXTENSIONS = [ScrollClearOfEditorTopBar.configure({ left: 60 })]
const ATTRIBUTES = { 'aria-label': 'Code view', class: PAGE_DOCUMENT }
const faultsOf = settingFaultsIn(usePageComponents(), useAllSiteData())
const problemsIn = (code: string) => {
	const schema = editorStore.editor?.schema
	return schema ? codeViewProblems(schema, code, faultsOf) : []
}
</script>
