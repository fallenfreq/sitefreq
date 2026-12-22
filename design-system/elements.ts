// The HTML elements a theme gives a look to only when they wear `sf`: each element with a meaning of
// its own (element-markers.md). A theme's rule names one of these, or a `div` or `span` by a class;
// never a bare element.
export const ELEMENTS_WITH_A_THEME_LOOK = [
	// Controls and forms
	'a',
	'button',
	'fieldset',
	'form',
	'input',
	'label',
	'legend',
	'output',
	'progress',
	'select',
	'textarea',
	// Landmarks
	'article',
	'aside',
	'footer',
	'header',
	'main',
	'nav',
	'section',
	// Disclosure and modals
	'details',
	'dialog',
	'summary',
	// Tables
	'caption',
	'table',
	'tbody',
	'td',
	'tfoot',
	'th',
	'thead',
	'tr',
	// Lists
	'dd',
	'dl',
	'dt',
	'li',
	'menu',
	'ol',
	'ul',
	// Media
	'audio',
	'canvas',
	'figcaption',
	'figure',
	'img',
	'picture',
	'video',
	// Block text
	'blockquote',
	'code',
	'h1',
	'h2',
	'h3',
	'h4',
	'h5',
	'h6',
	'hr',
	'kbd',
	'p',
	'pre',
	// Inline text
	'abbr',
	'b',
	'cite',
	'del',
	'dfn',
	'em',
	'i',
	'ins',
	'mark',
	'q',
	's',
	'small',
	'strong',
	'sub',
	'sup',
	'time',
	'u',
] as const

// The generic boxes: they may wear `sf` or other classes but needn't, as nothing calls for styling
// every one alike. A theme's rule names one only by a class (`span.sf-loudness-3`).
export const GENERIC_BOXES = ['div', 'span'] as const

// Every element a theme's rule may name.
export const RULE_ELEMENTS = [...ELEMENTS_WITH_A_THEME_LOOK, ...GENERIC_BOXES] as const
export type RuleElement = (typeof RULE_ELEMENTS)[number]

// The elements above on their way out: each still works, until a later release removes it
// (docs/design-system/changing-the-vocabulary.md, "Removing or changing a name").
export const DEPRECATED_ELEMENTS: readonly RuleElement[] = []

// The pseudo-elements a theme's rule may style in place of the element: the theme's own
// decorations, and a field's hint text, which any theme that colours a field must keep readable.
export const PSEUDO_ELEMENTS_WITH_A_THEME_LOOK = ['before', 'after', 'placeholder'] as const

// The pseudo-elements on their way out, as the elements' above.
export const DEPRECATED_PSEUDO_ELEMENTS: readonly (typeof PSEUDO_ELEMENTS_WITH_A_THEME_LOOK)[number][] =
	[]
