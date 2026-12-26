import { platformKeybindings, type PlatformKeybinding } from '#/config/platformKeybindings'
import { notify } from '#/services/toast'
import { keysAsWritten, keysPressed } from '#/utils/keysPressed'
import type { Plugin } from 'vue'

// Each of the platform's keybindings by its keys, for a Mac and for the rest, whichever this is.
const platformByKeys = new Map(
	Object.entries(platformKeybindings).flatMap(([name, keys]) =>
		keys.flatMap((one) =>
			['Cmd', 'Ctrl'].map((mod) => [keysAsWritten(one.replace('Mod', mod)), name] as const),
		),
	),
)

/** Whether an event is the keys of one of the platform's keybindings. */
export const isPlatformKeybinding = (event: KeyboardEvent, name: PlatformKeybinding): boolean =>
	platformByKeys.get(keysPressed(event)) === name

/**
 * What to tell whoever set a keybinding: that it takes over one of the platform's, unless they've
 * said that it replaces that one.
 */
export function takeoverMessage(
	keys: string,
	replacesPlatformKeybinding?: PlatformKeybinding,
): string | undefined {
	const replaced = platformByKeys.get(keysAsWritten(keys))
	if (!replaced || replaced === replacesPlatformKeybinding) return undefined
	return `${keys} now runs this site's keybinding instead of ${replaced}. Change it, remove it, or add replacesPlatformKeybinding: '${replaced}' to it.`
}

const siteKeybindings = new Map<string, () => void>()

/**
 * A keybinding for the whole app, added at startup: `addKeybinding('Ctrl+Shift+K', go)`.
 *
 * The keys are Ctrl or Cmd, with Shift or Alt if wanted, then a letter or digit as printed on the
 * key, a symbol the keyboard types without Shift or Alt (`Ctrl+/`), or another key by the browser's
 * name for it (`Ctrl+ArrowUp`; `event.key`). Ctrl and Cmd are different keys: for both, add both.
 * Startup refuses keys without either, Shift with a symbol, and the same keys twice.
 *
 * It wins over the platform's keybinding on the same keys, and the browser's. While the site is
 * being developed, a message says when it takes over one of the platform's.
 * @param keys The keys, as `Ctrl+Shift+K`.
 * @param run What they do.
 * @param options What it replaces.
 * @param options.replacesPlatformKeybinding The platform's keybinding it's meant to replace, such
 * as `Save`, so the message isn't shown.
 */
export function addKeybinding(
	keys: string,
	run: () => void,
	options: { replacesPlatformKeybinding?: PlatformKeybinding } = {},
): void {
	const written = keysAsWritten(keys)
	if (siteKeybindings.has(written))
		throw new Error(`The site has two keybindings on ${keys}: change or remove one`)
	siteKeybindings.set(written, run)

	// The mode, not DEV: a site is developed with a watch build, where DEV is false.
	if (import.meta.env.MODE !== 'development') return
	const message = takeoverMessage(keys, options.replacesPlatformKeybinding)
	if (message) notify({ message, variant: 'warning', duration: 0 })
}

// A held key comes again and again: it's still the site's, and runs once.
const runSiteKeybinding = (event: KeyboardEvent): void => {
	const run = siteKeybindings.get(keysPressed(event))
	if (!run) return
	event.preventDefault()
	event.stopPropagation()
	if (!event.repeat) run()
}

const globalKeyPlugin: Plugin = {
	install() {
		// On the key's way down to the page, so the site's runs before the platform's can.
		window.addEventListener('keydown', runSiteKeybinding, { capture: true })
	},
}

export default globalKeyPlugin
