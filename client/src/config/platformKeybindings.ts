// The platform's own keybindings, by the names people know them by: what a site's keybinding is
// compared with, so the site is told when it takes one over (plugins/globalKeyPlugin.ts). The
// editor's keys come from TipTap, without names and only once the editor has loaded, so they're
// written here too, and a quick test compares the two both ways (client/test/keybindings.test.mjs).
//
// Keys that type or move (Enter, Tab, Backspace with Ctrl or Cmd) aren't here: they do what they do
// in any text box.

/**
 * One of the platform's keybindings, by name. They're the editor's: its formatting, on Cmd on a
 * Mac and Ctrl elsewhere, and Save, on either.
 */
export type PlatformKeybinding =
	| 'Save'
	| 'Undo'
	| 'Redo'
	| 'Select all'
	| 'Bold'
	| 'Italic'
	| 'Underline'
	| 'Strikethrough'
	| 'Inline code'
	| 'Paragraph'
	| 'Heading 1'
	| 'Heading 2'
	| 'Heading 3'
	| 'Code block'
	| 'Numbered list'
	| 'Bullet list'
	| 'Task list'
	| 'Line break'

/** `Mod` is Cmd on a Mac and Ctrl elsewhere, as TipTap has it. One name for each set of keys. */
export const platformKeybindings: Record<PlatformKeybinding, readonly `Mod+${string}`[]> = {
	Save: ['Mod+S'],
	Undo: ['Mod+Z'],
	Redo: ['Mod+Shift+Z', 'Mod+Y'],
	'Select all': ['Mod+A'],
	// Quote's keys too, by TipTap's defaults, but Bold gets them.
	Bold: ['Mod+B', 'Mod+Shift+B'],
	Italic: ['Mod+I', 'Mod+Shift+I'],
	Underline: ['Mod+U', 'Mod+Shift+U'],
	Strikethrough: ['Mod+Shift+S'],
	'Inline code': ['Mod+E'],
	Paragraph: ['Mod+Alt+0'],
	'Heading 1': ['Mod+Alt+1'],
	'Heading 2': ['Mod+Alt+2'],
	'Heading 3': ['Mod+Alt+3'],
	'Code block': ['Mod+Alt+C'],
	'Numbered list': ['Mod+Shift+7'],
	'Bullet list': ['Mod+Shift+8'],
	'Task list': ['Mod+Shift+9'],
	'Line break': ['Mod+Enter'],
}
