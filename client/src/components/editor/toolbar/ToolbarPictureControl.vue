<template>
	<ToolbarPanelItem
		v-model:open="open"
		:icon="replaces ? 'find_replace' : 'add_photo_alternate'"
		:tooltip="tooltip"
		align="start"
	>
		<div
			ref="panel"
			role="group"
			:aria-label="tooltip"
			class="picture-panel sl-stack sf-gap-sm"
			:class="{ 'sf-on-targeted': isOver }"
			@dragover.prevent="isOver = true"
			@dragleave="isOver = false"
			@drop.prevent.stop="onDrop"
			@paste="onPaste"
		>
			<!-- A picture that takes another's place keeps its description. -->
			<PictureDescription
				v-if="!replaces"
				v-model:description="description"
				v-model:is-decoration="isDecoration"
			/>
			<div v-if="isAdmin" class="sl-cluster sf-gap-xs">
				<SfButton :loudness="3" variant="primary" @click="picker?.click()">
					Choose a picture
				</SfButton>
				<SfButton :loudness="2" @click="onLook">Your pictures</SfButton>
			</div>
			<p v-else class="sf-text-sm sf-loudness-1">
				Sign in as an admin to add a picture of your own.
			</p>
			<!-- Not a url field: that refuses an address on this site (/picture.svg). -->
			<form class="sl-stack sf-gap-xs" @submit.prevent="onAddress">
				<label :for="`${id}-address`">Or a picture's web address</label>
				<div class="sl-split sf-gap-xs" style="--sl-template: minmax(0, 1fr) auto">
					<input
						:id="`${id}-address`"
						v-model.trim="address"
						type="text"
						inputmode="url"
						required
						placeholder="https://"
						class="sf sf-field"
					/>
					<SfButton type="submit" :loudness="2">Add it</SfButton>
				</div>
			</form>
			<!-- The browser's own file picker, which the button opens. -->
			<input
				ref="picker"
				type="file"
				accept="image/*"
				:multiple="!replaces"
				aria-label="Picture"
				hidden
				@change="choose([...(picker?.files ?? [])])"
			/>
		</div>
	</ToolbarPanelItem>
	<!-- Over the page, not in the toolbar, which cuts off what's wider than it; and over the editor's
	     bars, which are over a page's other panels. -->
	<Teleport to="body">
		<div class="picture-picker">
			<StackableSheet
				mobile-height="85%"
				desktop-width="min(40rem, 60%)"
				:open="isLooking"
				label="Your pictures"
				@close="onLookedEnough"
			>
				<PictureGrid v-if="isLooking" @pick="onPickUploaded" />
			</StackableSheet>
		</div>
	</Teleport>
</template>

<script setup lang="ts">
import PictureDescription from '#/components/editor/PictureDescription.vue'
import StackableSheet from '#/components/layout/StackableSheet.vue'
import PictureGrid from '#/components/pictures/PictureGrid.vue'
import SfButton from '#/components/ui/SfButton.vue'
import { useIsAdmin } from '#/composables/useIsAdmin'
import type { ToolbarItemContext } from '#/editor/extensions/floatingToolbar/types'
import type { PictureSource } from '#/editor/extensions/pictureUploads'
import { filesIn } from '#/pictures/filesDropped'
import type { Picture } from '#/services/pictures'
import type { Editor } from '@tiptap/vue-3'
import { onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import ToolbarPanelItem from './ToolbarPanelItem.vue'

// Asks which picture: a new one at the cursor, or one in place of the picture selected. `/image`
// opens it too.
const props = defineProps<{
	editor: Editor
	context: ToolbarItemContext
	tooltip: string
	replaces?: boolean
}>()

const id = useId()
const isAdmin = useIsAdmin()
const panel = useTemplateRef<HTMLElement>('panel')
const picker = useTemplateRef<HTMLInputElement>('picker')
const open = ref(false)
const isOver = ref(false)
const description = ref('')
const isDecoration = ref(false)
const address = ref('')

const { asking } = props.editor.storage.pictureUploads
const openIfAsked = () => {
	if (props.replaces || !asking.value) return
	asking.value = false
	// The toolbar scrolls sideways where it's narrow, and the panel sits by its button.
	panel.value
		?.closest('[popover]')
		?.previousElementSibling?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
	open.value = true
}
onMounted(openIfAsked)
watch(asking, openIfAsked)

// Each time it opens, it asks afresh, and has the keys.
watch(open, (isOpen) => {
	if (!isOpen) return
	description.value = ''
	isDecoration.value = false
	address.value = ''
	if (picker.value) picker.value.value = ''
	requestAnimationFrame(() =>
		panel.value?.querySelector<HTMLElement>('input:not([hidden]), button')?.focus(),
	)
})

// The panel closes for the sheet; what was typed in it is kept for the picture picked.
const isLooking = ref(false)
const onLook = () => {
	open.value = false
	isLooking.value = true
}
// Closed with none picked: the keys go back to the page.
const onLookedEnough = () => {
	isLooking.value = false
	props.editor.commands.focus()
}
const onPickUploaded = (uploaded: Picture) => {
	isLooking.value = false
	add({ uploaded })
}

const add = (source: PictureSource) => {
	open.value = false
	const chain = props.editor.chain()
	if (!props.replaces)
		chain.addPicture(source, {
			description: description.value,
			isDecoration: isDecoration.value,
		})
	else if (props.context.nodePos !== null) chain.replacePicture(props.context.nodePos, source)
	chain.focus().run()
}
const choose = (files: readonly File[]) => {
	if (files.length > 0 && isAdmin.value) add({ files })
}
function onDrop(event: DragEvent) {
	isOver.value = false
	choose(filesIn(event.dataTransfer))
}
// Words copied from a spreadsheet carry a picture of its cells: they're pasted as words.
function onPaste(event: ClipboardEvent) {
	const files = filesIn(event.clipboardData)
	if (files.length === 0) return
	event.preventDefault()
	choose(files)
}
const onAddress = () => {
	if (address.value) add({ address: address.value })
}
</script>

<style scoped>
@layer ui {
	.picture-panel {
		inline-size: min(22rem, 80vw);
	}
	.picture-picker {
		--z-panel: var(--z-modal);
	}
}
</style>
