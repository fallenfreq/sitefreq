import { h, type VNode, type VNodeArrayChildren } from 'vue'

const ELEMENT_NODE = 1
const TEXT_NODE = 3

const isElement = (node: Node): node is Element => node.nodeType === ELEMENT_NODE

/**
 * An element's attributes as Vue's props, each set as an attribute (Vue's `^`), as the serializer
 * drew it: Vue sets some names as properties otherwise (`checked`, `width`). Its classes and style
 * as Vue's own.
 */
export function asProps(attributes: Readonly<Record<string, string>>): Record<string, string> {
	const props: Record<string, string> = {}
	for (const [name, value] of Object.entries(attributes))
		props[name === 'class' || name === 'style' ? name : `^${name}`] = value
	return props
}

/** An element's attributes, by name. */
export function attributesOf(element: Element): Record<string, string> {
	const attributes: Record<string, string> = {}
	for (const { name, value } of element.attributes) attributes[name] = value
	return attributes
}

/**
 * DOM as Vue's elements: an element, its attributes and what's in it, and text. `drawAs` draws an
 * element its own way, given what's in it already drawn; nothing, and it's drawn as it is.
 */
export function toVNodes(
	nodes: Iterable<Node>,
	drawAs: (element: Element) => VNode | undefined,
): VNodeArrayChildren {
	const drawn: VNodeArrayChildren = []
	for (const node of nodes) {
		if (node.nodeType === TEXT_NODE) drawn.push(node.textContent ?? '')
		else if (isElement(node))
			drawn.push(
				drawAs(node)
					?? h(
						node.localName,
						asProps(attributesOf(node)),
						toVNodes(node.childNodes, drawAs),
					),
			)
	}
	return drawn
}
