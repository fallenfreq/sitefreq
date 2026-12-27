<template>
	<SfStatusDisplay v-if="invalid" state="error" message="This page can't be shown." />
	<!-- page-content: in an inset, its blocks become the inset's items (slLayout.ts). -->
	<EditorContent v-else-if="editor" class="page-content" :editor="editor" />
</template>

<script setup lang="ts">
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import { useEditor } from '#/composables/editor/useEditor'
import { getContentExtensions } from '#/config/editor/contentExtensions'
import { usePageComponents } from '#/config/editor/pageComponents'
import { EditorContent } from '@tiptap/vue-3'
import { ref, watch } from 'vue'

// A page's content with no shell around it — the page route, a sheet or anything else
// puts it where it wants.
const props = defineProps<{
	page: { contentJson: string }
}>()

const invalid = ref(false)

const editor = useEditor({
	editable: false,
	content: '',
	extensions: [...getContentExtensions({ components: usePageComponents() })],
	editorProps: {
		// TipTap calls every editor a text field. This one can't be typed in, so its box is nothing
		// to a screen reader, which reads what's in it.
		attributes: { role: 'none' },
		handleDOMEvents: {
			// A selection reaching outside the page's content (Select all) is the browser's to copy:
			// ProseMirror doesn't follow it there, so it would copy what was selected before, such as
			// a few words or an icon clicked on.
			copy: ({ dom }) => {
				const { anchorNode, focusNode } = getSelection() ?? {}
				return ![anchorNode, focusNode].every((node) => node && dom.contains(node))
			},
		},
	},
})

watch(
	[editor, () => props.page.contentJson],
	([ed, json]) => {
		if (!ed) return
		try {
			ed.commands.setContent(JSON.parse(json), { errorOnInvalidContent: true })
			invalid.value = false
		} catch {
			invalid.value = true
		}
	},
	{ immediate: true },
)
</script>
