<template>
	<!-- A list of options for what's typed after the slash: the cursor stays in the editor, the
	     arrow keys and the pointer move the highlight, Enter or a press picks. Open while TipTap
	     shows it (menu.ts), placed against what's typed; in the page from the start, so it
	     can open. -->
	<Teleport to="body">
		<SfPopover class="slash-menu sf-size-xs" :anchor="anchor" :open="true">
			<SfOptionList
				v-if="items.length"
				:id="listId"
				v-model:highlighted="highlighted"
				:label="label"
				:options="items"
				:option-key="(item) => item.title"
				@pick="pick"
			>
				<template #default="{ option }">{{ option.title }}</template>
			</SfOptionList>
			<div v-else class="slash-empty sf-loudness-1 sf-size-xs">No {{ label }}</div>
		</SfPopover>
	</Teleport>
</template>

<script lang="ts" setup>
import SfOptionList from '#/components/ui/SfOptionList.vue'
import SfPopover from '#/components/ui/SfPopover.vue'
import { useHighlightedOption } from '#/composables/useHighlightedOption'
import type { MenuItem } from '#/editor/extensions/commands/menu'
import type { SuggestionProps } from '@tiptap/suggestion'
import { watchPostEffect } from 'vue'

const props = defineProps<
	Pick<SuggestionProps<MenuItem>, 'items' | 'editor' | 'range'> & {
		// Set once, when the menu opens (menu.ts).
		listId: string
		/** What it lists, as a screen reader is told: `Commands`. */
		label: string
	}
>()

const { highlighted, highlightedId, pick, onKeyDown } = useHighlightedOption(
	props.listId,
	() => props.items,
	(item) => item.command({ editor: props.editor, range: props.range }),
)

// The editor draws the span anew as it's typed in, so the CSS names it, not script.
const anchor = {
	name: '--slash-typed',
	element: () => props.editor.view.dom.querySelector('.slash-typed'),
}

// The editor keeps the focus, so while a row is highlighted it names the row and the list, and a
// screen reader reads the row the arrows reach. Taken off before each change and when the menu
// closes; after the update, so the row it names is in the page.
watchPostEffect((onCleanup) => {
	const id = highlightedId.value
	if (!id) return
	const field = props.editor.view.dom
	field.setAttribute('aria-controls', props.listId)
	field.setAttribute('aria-activedescendant', id)
	field.setAttribute('aria-autocomplete', 'list')
	onCleanup(() => {
		field.removeAttribute('aria-controls')
		field.removeAttribute('aria-activedescendant')
		field.removeAttribute('aria-autocomplete')
	})
})

// TipTap passes the editor's keys in through here (menu.ts).
defineExpose({ onKeyDown })
</script>

<style>
@layer ui {
	.slash-typed {
		anchor-name: --slash-typed;
	}

	/* A minimum width, so it doesn't narrow and widen as typing filters it. */
	.slash-menu {
		min-width: 200px;
	}
}
</style>

<style scoped>
@layer ui {
	.slash-empty {
		padding: var(--sf-padding);
		text-align: center;
	}
}
</style>
