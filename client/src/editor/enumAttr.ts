import type { PropSpec } from '#/config/editor/editorComponents'
import type { ExtensionAttribute } from '@tiptap/vue-3'

/**
 * A page component's setting with a fixed list of choices: `enumAttr('start', ['start', 'end'])`.
 * The Attributes panel offers them, and the editor refuses any other value.
 * @category Page components
 */
export const enumAttr = <T>(defaultValue: T, options: readonly T[]): PropSpec => ({
	default: defaultValue,
	options,
	validate: (value: unknown) => {
		if (!options.includes(value as T)) {
			throw new Error(
				`Expected one of ${options.map(String).join(', ')}, got "${String(value)}"`,
			)
		}
	},
})

// Tiptap's official `Attribute` is a type alias (not an interface), so we can't
// merge `options` into it via declaration merging. Narrow extension-attribute
// entries with this cast at the boundary instead — `extensionManager.attributes`
// is where consumers like the attribute panel discover the `options` field
// that `enumAttr` writes onto the spec.
export type EnumExtensionAttribute = ExtensionAttribute & {
	attribute: { options?: readonly unknown[] }
}
