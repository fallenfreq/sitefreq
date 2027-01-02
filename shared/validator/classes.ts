import type { Element } from 'hast'

// An element's classes, as hast lists them in `className`, for the rules that read them.
export const classesOf = (element: Element): string[] => element.properties.className ?? []

/** Pinned to an edge of its scroll area (`sl-pin-*`). */
export const isPinned = (element: Element) =>
	classesOf(element).some((name) => name.startsWith('sl-pin-'))
