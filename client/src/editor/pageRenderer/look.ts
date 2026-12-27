import type { DecorationAttrs } from '@tiptap/pm/view'

/**
 * Adds a look to an element as ProseMirror adds a node decoration's attributes: classes added to
 * its own, a style appended to its own, any other attribute set. Only through `getAttribute` and
 * `setAttribute`, so any document that builds elements can draw it.
 */
export function applyLook(element: Element, look: DecorationAttrs | null | undefined): void {
	for (const [name, value] of Object.entries(look ?? {})) {
		if (value === undefined) continue
		// A decoration's `nodeName` wraps text in an element; a look only adds to one.
		if (name === 'nodeName') throw new Error("A look can't change an element's tag")
		const own = element.getAttribute(name)
		if (name === 'class') {
			const classes = `${own ?? ''} ${value}`.split(/\s+/).filter(Boolean)
			element.setAttribute('class', [...new Set(classes)].join(' '))
		} else if (name === 'style') element.setAttribute('style', own ? `${own};${value}` : value)
		else element.setAttribute(name, value)
	}
}
