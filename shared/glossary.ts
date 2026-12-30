// The docs' glossary: the spec's words (@sitefreq/design-system/glossary) and the platform's
// own, each defined once. `pnpm docs:lists` makes docs/glossary.md from it; pages link a word's
// first use in each section to its entry (docs/README.md, "The glossary").
import {
	definitionOf,
	GLOSSARY as SPEC_GLOSSARY,
	TERM_KINDS as SPEC_TERM_KINDS,
	type Term as SpecTerm,
} from '@sitefreq/design-system/glossary'

// Where a term belongs: the spec's kinds, then the root theme's and the editor's. The glossary
// page groups its entries by it, in this order.
export const TERM_KINDS = [...SPEC_TERM_KINDS, 'root-theme', 'editor'] as const
export type TermKind = (typeof TERM_KINDS)[number]

export type Term = Omit<SpecTerm, 'kind'> & { readonly kind: TermKind }

const PLATFORM_GLOSSARY: readonly Term[] = [
	// The root theme's own
	{
		name: 'Part',
		kind: 'root-theme',
		definition:
			"A custom property the root theme's rules set for each other to read (`--sfx-*`), such as a line's thickness. Pages and components never set one; a theme built on our root theme does, and the app reads three.",
		forms: ['part', 'parts'],
		checked: false,
		more: [
			{
				doc: 'docs/design-system/themes/root-theme/parts.md',
				section: "Our root theme's parts",
			},
		],
	},
	{
		name: 'Bridge',
		kind: 'root-theme',
		definition:
			"A part a depth sets so a later rule can read its value, such as its surface's colour.",
		forms: ['bridge', 'bridges'],
		checked: true,
		more: [{ doc: 'docs/design-system/themes/root-theme/parts.md', section: 'Bridges' }],
	},
	{
		name: 'Glow',
		kind: 'root-theme',
		definition:
			'The ring of colour round a box at loudness 2 or 3 that is current or selected, whether or not it has a fill of its own.',
		forms: ['glow'],
		checked: true,
		more: [{ doc: 'docs/design-system/themes/root-theme/parts.md', section: 'Fill parts' }],
	},

	// The editor's
	{
		name: 'Page frame',
		kind: 'editor',
		definition:
			"What's round a page, such as its nav and footer: a page itself, holding a `frame-page` block where each page shown in it goes.",
		forms: ['page frame', 'page frames'],
		checked: false,
	},
	{
		name: 'Attributes panel',
		kind: 'editor',
		definition:
			"The editor's panel listing a block's classes and settings, and why it has a warning.",
		forms: ['Attributes panel'],
		checked: true,
	},
	{
		name: 'Code view',
		kind: 'editor',
		definition: "The editor's view of the page as HTML, which can be edited.",
		forms: ['code view'],
		checked: true,
	},
	{
		name: 'Breadcrumbs',
		kind: 'editor',
		definition:
			"The second row of the editor's top bar, naming the blocks around the cursor; a click on one selects it.",
		forms: ['breadcrumbs'],
		checked: true,
	},
	{
		name: 'Unsaved-changes prompt',
		kind: 'editor',
		definition: 'The question asked before leaving a page with changes not saved.',
		forms: ['unsaved-changes prompt'],
		checked: true,
	},
	{
		name: 'Tools',
		kind: 'editor',
		definition:
			"The editor's controls that set classes on a block or on its text: the colours, Corners and the text styles.",
		forms: ['tools'],
		checked: false,
	},
	{
		name: 'Node view',
		kind: 'editor',
		definition: "A block the editor draws with a Vue component. TipTap's name.",
		forms: ['node view', 'node views'],
		checked: true,
		more: [{ doc: 'docs/design-system/components/README.md', section: 'Components' }],
	},
]

export const GLOSSARY: readonly Term[] = [...SPEC_GLOSSARY, ...PLATFORM_GLOSSARY]

export type { More } from '@sitefreq/design-system/glossary'
export { definitionOf }
