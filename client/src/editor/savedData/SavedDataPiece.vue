<template>
	<NodeViewWrapper as="span" :title="written">{{ shown }}</NodeViewWrapper>
</template>

<script setup lang="ts">
import { useAllSiteData } from '#/siteData/siteData'
import { asWritten, textAt } from '@sitefreq/shared/dataInText'
import { nodeViewProps, NodeViewWrapper } from '@tiptap/vue-3'
import { computed } from 'vue'
import { pathOf } from './pieces'

// A piece of saved data in a line, as the page shows it: its value, which follows the data's changes, or how
// it's written where there's none.
const props = defineProps(nodeViewProps)
const siteData = useAllSiteData()
const path = computed(() => pathOf(props.node))
const written = computed(() => asWritten(path.value))
const shown = computed(() => textAt(siteData, path.value) ?? written.value)
</script>
