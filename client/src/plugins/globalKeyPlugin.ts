import type { Plugin } from 'vue'

type KeyFunctionMap = Record<string, () => void>

const keyFunctionMap: KeyFunctionMap = {}

const handleKeydown = (event: KeyboardEvent): void => {
	const keyCombo = `${event.metaKey ? 'Cmd+' : ''}${event.ctrlKey ? 'Ctrl+' : ''}${event.shiftKey ? 'Shift+' : ''}${event.altKey ? 'Alt+' : ''}${event.key}`

	const keyFunction = keyFunctionMap[keyCombo]
	if (keyFunction) {
		keyFunction()
	}
}

/**
 * A keyboard shortcut for the whole app, added once at startup: `addKeyCombo('Ctrl+Shift+K', go)`.
 * The combo is its modifiers in the order Cmd, Ctrl, Shift, Alt, each followed by `+`, then the
 * key as the browser names it (`event.key`: `K` with Shift held). A combo already added keeps
 * its first function.
 * @category Keys and dark mode
 */
const addKeyCombo = (keyCombo: string, func: () => void): void => {
	if (keyFunctionMap[keyCombo]) {
		console.log(`Key combo ${keyCombo} is already registered.`)
		return
	}
	keyFunctionMap[keyCombo] = func
}

const globalKeyPlugin: Plugin = {
	install() {
		window.addEventListener('keydown', handleKeydown)
	},
}

export default globalKeyPlugin
export { addKeyCombo }
