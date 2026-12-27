<template>
	<SfStatusDisplay v-if="!drawn" state="error" message="This page can't be shown." />
	<!-- page-content: in an inset, its blocks become the inset's items. page-document: the page's
	     box for its blocks, as in the editor (slLayout.ts). -->
	<div v-else class="page-content">
		<div :class="PAGE_DOCUMENT"><DrawnPage /></div>
	</div>
</template>

<script setup lang="ts">
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import { PAGE_DOCUMENT } from '#/editor/pageDocument'
import { usePublishedPage } from '#/editor/publishedPage'
import { computed, type FunctionalComponent } from 'vue'

// A page's content with no shell around it — the page route, a sheet or anything else
// puts it where it wants.
const props = defineProps<{
	page: { contentJson: string }
}>()

const draw = usePublishedPage()
const drawn = computed(() => draw(props.page.contentJson))
const DrawnPage: FunctionalComponent = () => drawn.value
</script>
