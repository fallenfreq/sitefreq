// From client/: pnpm test.
import { extensions, getExtensionField, resolveExtensions } from '@tiptap/core'
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { getContentExtensions } from '../src/config/editor/contentExtensions.ts'
import { joinPageComponents } from '../src/config/editor/pageComponents.ts'
import { platformKeybindings } from '../src/config/platformKeybindings.ts'
import { isPlatformKeybinding, takeoverMessage } from '../src/plugins/globalKeyPlugin.ts'
import { keysAsWritten, keysPressed } from '../src/utils/keysPressed.ts'

const platformHere = Object.getOwnPropertyDescriptor(navigator, 'platform')
const onPlatform = (platform) =>
	Object.defineProperty(navigator, 'platform', { value: platform, configurable: true })
afterEach(() => {
	if (platformHere) Object.defineProperty(navigator, 'platform', platformHere)
	else delete navigator.platform
})

// A key as a browser reports it: the character it makes, and the key's number, which for a letter
// or digit is that of its capital.
const press = (held, key, keyCode) => ({
	key,
	keyCode,
	metaKey: held.includes('Cmd'),
	ctrlKey: held.includes('Ctrl'),
	shiftKey: held.includes('Shift'),
	altKey: held.includes('Alt'),
})

test("the list has every keybinding of the editor's that isn't typing, and no other", () => {
	// TipTap builds each extension's keys for an editor, which none reads until its key is pressed.
	const editor = new Proxy(() => editor, { get: () => editor })
	const editorKeys = () =>
		resolveExtensions([
			extensions.Keymap,
			...getContentExtensions({ components: joinPageComponents() }),
		]).flatMap((extension) => {
			const add = getExtensionField(extension, 'addKeyboardShortcuts', {
				name: extension.name,
				options: extension.options,
				storage: {},
				editor,
				type: {},
			})
			return add ? Object.keys(add()) : []
		})
	// As the list writes them. A capital means Shift is held; я is on the Z key.
	const asListed = (keys) => {
		const parts = keys.split('-')
		const key = parts.at(-1)
		const isShifted = /^[A-Z]$/.test(key) || parts.includes('Shift')
		return [
			parts.includes('Mod') ? 'Mod' : 'Ctrl',
			isShifted && 'Shift',
			parts.includes('Alt') && 'Alt',
			key === 'я' ? 'Z' : key.length === 1 ? key.toUpperCase() : key,
		]
			.filter(Boolean)
			.join('+')
	}
	// Those that type or move: the last five a Mac's own, in any text box.
	const typing = [
		'Mod+Backspace',
		'Mod+Delete',
		'Ctrl+A',
		'Ctrl+E',
		'Ctrl+D',
		'Ctrl+H',
		'Ctrl+Alt+Backspace',
	]
	const listed = Object.entries(platformKeybindings).flatMap(([name, keys]) =>
		name === 'Save' ? [] : keys,
	)

	for (const platform of ['MacIntel', 'Win32']) {
		onPlatform(platform)
		const own = editorKeys()
			// A site's keybinding needs Ctrl or Cmd, so it can take over no others.
			.filter((keys) => /\b(Mod|Ctrl|Cmd|Meta)-/.test(keys))
			.map(asListed)
			.filter((keys) => !typing.includes(keys))
		assert.deepEqual([...new Set(own)].sort(), [...listed].sort(), platform)
	}
})

test('no keys are listed under two names', () => {
	const keys = Object.values(platformKeybindings).flat()
	assert.equal(new Set(keys).size, keys.length)
})

test('a letter or digit is the one on the key, whatever character it makes', () => {
	onPlatform('MacIntel')
	for (const [keys, event] of [
		['Ctrl+S', press(['Ctrl'], 's', 83)],
		['Ctrl+Shift+K', press(['Ctrl', 'Shift'], 'K', 75)],
		// Caps Lock on.
		['Ctrl+Shift+K', press(['Ctrl', 'Shift'], 'k', 75)],
		['Ctrl+Shift+8', press(['Ctrl', 'Shift'], '*', 56)],
		['Cmd+Alt+1', press(['Cmd', 'Alt'], '¡', 49)],
		['Ctrl+Z', press(['Ctrl'], 'я', 90)],
		['Ctrl+/', press(['Ctrl'], '/', 191)],
		// A French keyboard's, where an English one's M is.
		['Ctrl+,', press(['Ctrl'], ',', 188)],
		['Ctrl++', press(['Ctrl'], '+', 187)],
		// The number pad's.
		['Ctrl++', press(['Ctrl'], '+', 107)],
		['Ctrl+/', press(['Ctrl'], '/', 111)],
		// Alt+E on a Mac.
		['Ctrl+Alt+E', press(['Ctrl', 'Alt'], 'Dead', 69)],
		['Ctrl+Space', press(['Ctrl'], ' ', 32)],
		['Ctrl+ArrowUp', press(['Ctrl'], 'ArrowUp', 38)],
	])
		assert.equal(keysPressed(event), keysAsWritten(keys), keys)
})

test('a keydown with no key, as a browser filling in a form sends, is no keybinding', () => {
	assert.equal(keysPressed(press([], undefined, 0)), '')
})

test('the modifiers are read in any order', () => {
	assert.equal(keysAsWritten('Shift+Ctrl+K'), keysAsWritten('Ctrl+Shift+K'))
})

test('on Windows, AltGr types its character, though it arrives as Ctrl+Alt', () => {
	onPlatform('Win32')
	// @ on a German keyboard.
	assert.notEqual(keysPressed(press(['Ctrl', 'Alt'], '@', 81)), keysAsWritten('Ctrl+Alt+Q'))
	assert.equal(keysPressed(press(['Ctrl', 'Alt'], 'q', 81)), keysAsWritten('Ctrl+Alt+Q'))
})

test('keys that would not work, or would stop typing, are refused', () => {
	for (const keys of ['/', 'Escape', 'Shift+K', 'Alt+K', 'Ctrl+'])
		assert.throws(() => keysAsWritten(keys), /needs Ctrl or Cmd/, keys)
	assert.throws(() => keysAsWritten('Ctrl+Shift+?'), /has Shift with a symbol/)
	assert.throws(() => keysAsWritten('Control+S'), /has Control, which isn't one of/)
	assert.throws(() => keysAsWritten('Mod+S'), /has Mod, which isn't one of/)
})

test("taking over a platform keybinding is told, on a Mac's keys and the rest's", () => {
	for (const keys of ['Ctrl+S', 'Cmd+S'])
		assert.equal(
			takeoverMessage(keys),
			`${keys} now runs this site's keybinding instead of Save. Change it, remove it, or add replacesPlatformKeybinding: 'Save' to it.`,
		)
	assert.match(takeoverMessage('Shift+Ctrl+8'), /instead of Bullet list\./)
	assert.equal(takeoverMessage('Ctrl+Shift+K'), undefined)
})

test("once acknowledged it isn't told, until the keys are another keybinding's", () => {
	assert.equal(takeoverMessage('Ctrl+S', 'Save'), undefined)
	assert.match(takeoverMessage('Ctrl+B', 'Save'), /instead of Bold\./)
	// Nothing of the platform's is on them any more.
	assert.equal(takeoverMessage('Ctrl+Shift+K', 'Save'), undefined)
})

test('Save has Ctrl+S and Cmd+S, and not with Shift', () => {
	assert.ok(isPlatformKeybinding(press(['Ctrl'], 's', 83), 'Save'))
	assert.ok(isPlatformKeybinding(press(['Cmd'], 's', 83), 'Save'))
	assert.ok(!isPlatformKeybinding(press(['Cmd', 'Shift'], 'S', 83), 'Save'))
})

// Vite gives the app the mode, so it loads the code here. As in the build a site is developed with,
// and the one that goes live, NODE_ENV is production in both.
test('the message shows while the site is being developed, and only then', async () => {
	const nodeEnv = process.env.NODE_ENV
	process.env.NODE_ENV = 'production'
	const shownIn = async (mode) => {
		const vite = await createServer({
			root: fileURLToPath(new URL('..', import.meta.url)),
			configFile: false,
			mode,
			logLevel: 'error',
			appType: 'custom',
			server: { middlewareMode: true, hmr: false, ws: false },
			optimizeDeps: { noDiscovery: true, include: [] },
		})
		try {
			const { addKeybinding } = await vite.ssrLoadModule('/src/plugins/globalKeyPlugin.ts')
			const { toasts } = await vite.ssrLoadModule('/src/services/toast.ts')
			addKeybinding('Ctrl+S', () => undefined)
			addKeybinding('Ctrl+B', () => undefined, { replacesPlatformKeybinding: 'Bold' })
			return toasts.map(({ message }) => message)
		} finally {
			await vite.close()
		}
	}
	try {
		assert.deepEqual(await shownIn('development'), [takeoverMessage('Ctrl+S')])
		assert.deepEqual(await shownIn('production'), [])
	} finally {
		if (nodeEnv === undefined) delete process.env.NODE_ENV
		else process.env.NODE_ENV = nodeEnv
	}
})
