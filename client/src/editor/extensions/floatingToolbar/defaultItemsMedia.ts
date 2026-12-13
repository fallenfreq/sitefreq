import ToolbarImageUrlControl from '#/components/editor/toolbar/ToolbarImageUrlControl.vue'
import ToolbarLinkControl from '#/components/editor/toolbar/ToolbarLinkControl.vue'
import ToolbarYouTubeUrlControl from '#/components/editor/toolbar/ToolbarYouTubeUrlControl.vue'
import { getNodeAlias } from '#/utils/editor/nodeRegistry'
import { toolbarCustomItem } from './toolbarItemFactory'

export const mediaItems = [
	// --- Media URL editing ---
	toolbarCustomItem(
		'image-url',
		(_e, ctx) => ctx.activeNode.type.name === 'image',
		ToolbarImageUrlControl,
		{ tooltip: `${getNodeAlias('image')} address` },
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
		(editor) =>
			editor.isActive('link')
			|| (editor.state.selection.$from.parent.type.isTextblock
				&& editor.state.selection.$from.parent.type.name !== 'codeBlock'),
		ToolbarLinkControl,
		{ tooltip: 'Link' },
	),
]
