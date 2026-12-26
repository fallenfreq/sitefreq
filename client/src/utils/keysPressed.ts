// Which keys an event is, and which keys a keybinding is written as, in one form, so the two compare
// as text: `Ctrl+Shift+K`.

const modifierOrder = ['Cmd', 'Ctrl', 'Shift', 'Alt'] as const
type Modifier = (typeof modifierOrder)[number]
const isModifier = (word: string): word is Modifier =>
	modifierOrder.some((modifier) => modifier === word)

const inOneForm = (modifiers: ReadonlySet<string>, key: string) =>
	[...modifierOrder.filter((modifier) => modifiers.has(modifier)), key.toUpperCase()].join('+')

const letterOrDigit = /^[a-z0-9]$/i
const isWindows = () => navigator.platform.startsWith('Win')

// The key's letter or digit, else its name or its symbol. Shift and a Mac's Alt make another
// character of a letter or digit (Shift+8 is `*`; Alt+E is `Dead`, an accent waiting for its
// letter), and so does a keyboard set to another alphabet: `keyCode` still has the letter or digit,
// as its capital (a small letter's number is a number pad key's). Not `code`, the key's place on an
// American keyboard, where a French one's comma is M. On Windows, Ctrl+Alt is also how AltGr
// arrives, which types: there it's the character typed.
function keyOf({ key, keyCode, ctrlKey, altKey }: KeyboardEvent): string {
	if (key === ' ') return 'Space'
	if ((key.length > 1 && key !== 'Dead') || letterOrDigit.test(key)) return key
	if (isWindows() && ctrlKey && altKey) return key
	const onTheKey = String.fromCharCode(keyCode)
	return /^[A-Z0-9]$/.test(onTheKey) ? onTheKey : key
}

/** The keys an event is, as `keysAsWritten` gives a keybinding's; none when it can't be one's. */
export function keysPressed(event: KeyboardEvent): string {
	// Every keybinding has Ctrl or Cmd. A browser filling in a form sends a keydown with no key.
	if (!event.ctrlKey && !event.metaKey) return ''
	const held = new Set<Modifier>()
	if (event.metaKey) held.add('Cmd')
	if (event.ctrlKey) held.add('Ctrl')
	if (event.shiftKey) held.add('Shift')
	if (event.altKey) held.add('Alt')
	return inOneForm(held, keyOf(event))
}

/** A keybinding's keys, its modifiers in any order. Refused when they aren't ones it can have. */
export function keysAsWritten(keys: string): string {
	// The key comes after the last `+`, or is `+` itself (`Ctrl++`).
	const [, before = '', key = ''] = /^((?:[^+]+\+)*)(.+)$/.exec(keys) ?? []
	const modifiers = before.split('+').filter(Boolean)
	const unknown = modifiers.find((word) => !isModifier(word))
	if (unknown)
		throw new Error(
			`The keybinding ${keys} has ${unknown}, which isn't one of ${modifierOrder.join(', ')}`,
		)
	// It acts everywhere in the app, so on a key alone it would stop that key typing, or Escape
	// closing a dialog.
	if (!modifiers.includes('Ctrl') && !modifiers.includes('Cmd'))
		throw new Error(`The keybinding ${keys} needs Ctrl or Cmd, so its key can still be typed`)
	// Which keys make a symbol differs by keyboard, and a Mac names it without Shift under Cmd.
	if (modifiers.includes('Shift') && key.length === 1 && !letterOrDigit.test(key))
		throw new Error(
			`The keybinding ${keys} has Shift with a symbol, which keyboards make in different ways: use a letter, a digit or another key`,
		)
	return inOneForm(new Set(modifiers), key)
}
