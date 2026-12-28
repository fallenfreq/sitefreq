import ToolbarLinkControl from '#/components/editor/toolbar/ToolbarLinkControl.vue'
import ToolbarPictureControl from '#/components/editor/toolbar/ToolbarPictureControl.vue'
import ToolbarPictureDescription from '#/components/editor/toolbar/ToolbarPictureDescription.vue'
import ToolbarYouTubeUrlControl from '#/components/editor/toolbar/ToolbarYouTubeUrlControl.vue'
import { getNodeAlias } from '#/utils/editor/nodeRegistry'
import type { Editor } from '@tiptap/vue-3'
import { toolbarCustomItem } from './toolbarItemFactory'

// In words a person writes, which code isn't.
const isInText = ({ state }: Editor) => {
	const { type } = state.selection.$from.parent
	return type.isTextblock && type.name !== 'codeBlock'
}

export const mediaItems = [
	// --- Pictures and videos ---
	toolbarCustomItem('picture', isInText, ToolbarPictureControl, { tooltip: 'Add a picture' }),
	toolbarCustomItem(
		'picture-replace',
		(_e, ctx) => ctx.activeNode.type.name === 'image',
		ToolbarPictureControl,
		{ tooltip: 'Replace picture', props: { replaces: true } },
	),
	toolbarCustomItem(
		'picture-description',
		(_e, ctx) => ctx.activeNode.type.name === 'image',
		ToolbarPictureDescription,
		{ tooltip: 'Picture description' },
	),
	toolbarCustomItem(
		'youtube-url',
		(_e, ctx) => ctx.activeNode.type.name === 'youtube',
		ToolbarYouTubeUrlControl,
		{ tooltip: `${getNodeAlias('youtube')} address` },
	),

	// --- Link controls ---
	toolbarCustomItem(
		'link',
		(editor) => editor.isActive('link') || isInText(editor),
		ToolbarLinkControl,
		{ tooltip: 'Link' },
	),
]
