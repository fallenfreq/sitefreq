// The menu of what can go where the cursor is, for TipTap's Suggestion: the slash menu's (suggestion.ts), and
// the saved data's (editor/savedData/).
import SlashCommands from '#/components/editor/SlashCommands.vue'
import type { Editor, Range } from '@tiptap/core'
import type { SuggestionOptions, SuggestionProps } from '@tiptap/suggestion'
import { VueRenderer } from '@tiptap/vue-3'

type Command = (props: { editor: Editor; range: Range }) => void
/** A row of the menu (SlashCommands.vue). */
export interface MenuItem {
	title: string
	command: Command
}

// Each menu opened gets its own list id: Vue counts its ids (useId) per render root, and TipTap
// renders each menu as a root of its own.
let menusOpened = 0

// The menu's own props alone, checked against them (VueRenderer takes any): TipTap's other
// suggestion props would land on the menu as attributes.
const menuProps = (props: SuggestionProps<MenuItem>, listId: string, label: string) =>
	({
		items: props.items,
		editor: props.editor,
		range: props.range,
		listId,
		label,
	}) satisfies InstanceType<typeof SlashCommands>['$props']

/** A menu of what can go where the cursor is, for TipTap's Suggestion: the slash menu's, and the saved
 * data's (savedData.ts). `label` names it for a screen reader. */
export const menuOf = (
	label: string,
): Pick<SuggestionOptions<MenuItem>, 'decorationClass' | 'render'> => ({
	// What's typed from the slash, or whatever opens it; the menu is placed against it (SlashCommands.vue).
	decorationClass: 'slash-typed',
	// The menu puts itself in the page and places itself (SlashCommands.vue).
	render: () => {
		let component: VueRenderer | null = null
		let listId = ''

		return {
			onStart: (props) => {
				listId = `slash-menu-${++menusOpened}`
				component = new VueRenderer(SlashCommands, {
					props: menuProps(props, listId, label),
					editor: props.editor,
				})
			},

			onUpdate: (props) => {
				// While it works the items out TipTap sends an update without them (loading), then
				// one with them; ours come at once, so the first would only swap the list for
				// "No Commands" and back on every keystroke.
				if (props.loading) return
				component?.updateProps(menuProps(props, listId, label))
			},

			onKeyDown: (props) => {
				if (props.event.key === 'Escape') {
					component?.destroy()
					return true
				}
				return component?.ref?.onKeyDown(props.event) ?? false
			},

			onExit: () => {
				component?.destroy()
				component = null
			},
		}
	},
})
