// The validator rules (docs/design-system/reference/validator-rules.md): the rules the system
// relies on that nothing else checks, each with its name, its type (ESLint's: a problem, or a
// suggestion that only points out the usual way) and its description: what it flags and where,
// then the section that gives the reason, cited, so the reason is written once. The page's list
// is made from them (`pnpm docs:lists`). A platform's validator builds each one, by its name.
// Each description is a template literal, so the citation check reads it whole.

export const VALIDATOR_RULES = {
	'max-hide-show-run': {
		type: 'suggestion',
		description: `100 or more blocks one after another in one box, each hiding or showing by width (responsive.md, "A hidden block leaves nothing behind").`,
	},
	'no-bleeding-center': {
		type: 'problem',
		description: `\`sl-center\` and \`sl-bleed\` on one box, a Centre block included (side-margins.md, "A centred column doesn't bleed").`,
	},
	'no-collapse-straight-in-columns': {
		type: 'problem',
		description: `A layout that collapses in a column of a split, Columns or a grid, with no other container between; one in an inset with none between isn't flagged (responsive.md, "Which box is the container").`,
	},
	'no-container-units': {
		type: 'problem',
		description: `In any CSS: a container query unit (\`cqw\`, \`cqh\`, \`cqi\`, \`cqb\`, \`cqmin\`, \`cqmax\`) (responsive.md, "Container query units").`,
	},
	'no-content-sized-box': {
		type: 'problem',
		description: `On a box that can hold blocks, such as a card or a list item: CSS that sizes the blocks inside by their content: a flex row; a box as wide as its content (an inline or table display, a float, or \`position: absolute\` or \`fixed\`) with no width set; a width or maximum width of \`fit-content\`, \`max-content\` or \`min-content\`; items aligned instead of stretched; or grid columns sized by their content (responsive.md, "Nothing sized by its content is a container").`,
	},
	'no-duplicate-id': {
		type: 'problem',
		description: `Two or more elements with the same id, matched exactly (\`Intro\` and \`intro\` differ) (page-format.md, "An id is one block's").`,
	},
	'no-over-in-component': {
		type: 'problem',
		description: `\`sl-over\` on a direct child of a component block (placing-over.md).`,
	},
	'no-over-with-placement': {
		type: 'problem',
		description: `\`sl-over\` with \`sl-pin-*\`, \`sl-bleed\`, \`sl-center\` or \`sl-row\` on one box (placing-over.md).`,
	},
	'no-overflow-hidden': {
		type: 'problem',
		description: `On a box that can hold blocks, such as a card or a list item: \`overflow: hidden\`, or \`hidden\` on one axis (\`overflow-x\`, \`overflow-y\`, \`overflow-inline\`, \`overflow-block\`) (docs/design-system/components/README.md, "Prefer overflow: clip to overflow: hidden").`,
	},
	'no-width-container': {
		type: 'problem',
		description: `In any CSS: making a box a container, which the boxes inside it can query (\`container-type\` or \`container\` set to \`size\` or \`inline-size\`), or \`contain: size\`, \`inline-size\` or \`strict\`; each stops a box growing to fit its content (docs/design-system/components/README.md, "Avoid containers of your own").`,
	},
	'one-arrangement-per-box': {
		type: 'problem',
		description: `A box with two or more classes that arrange what's inside it, a component block's own classes included (layout.md, "Layout primitives", "One arrangement per box").`,
	},
	'prefer-center-around-video': {
		type: 'suggestion',
		description: `\`sl-center\` on a video (page-format.md, "Defaults the author can override").`,
	},
	'prefer-overlay-on-over': {
		type: 'suggestion',
		description: `\`sl-over\` without \`sf-is-overlay\` (placing-over.md).`,
	},
	'prefer-pinned-row': {
		type: 'suggestion',
		description: `A table row with cells pinned to the top or bottom (\`sl-pin-top\`, \`sl-pin-bottom\`), one result per row (scroll-areas.md, "A table's row is pinned whole").`,
	},
	'prefer-plain-box-around-pinned-layout': {
		type: 'suggestion',
		description: `A pinned layout with a pinned child of its own (scroll-areas.md, "A pinned layout with pinned items of its own goes in a plain pinned box").`,
	},
	'prefer-table-for-pinned-headings': {
		type: 'suggestion',
		description: `A pinned child of \`sl-grid\`, \`sl-columns\` or \`sl-row\` (scroll-areas.md, "Pinned headings of rows and columns are a table").`,
	},
	'prefer-theme-color': {
		type: 'suggestion',
		description: `In a block's own inline style or its text's: a fixed colour, such as a hex, \`red\`, or \`rgb()\` with no \`var()\` in it; \`transparent\` and \`currentColor\` aren't flagged (page-format.md, "Theme values, or a value of its own").`,
	},
	'prefer-theme-radius': {
		type: 'suggestion',
		description: `In a block's own inline style or its text's: a corner size other than 0 (page-format.md, "Theme values, or a value of its own").`,
	},
	'prefer-theme-text': {
		type: 'suggestion',
		description: `In a block's own inline style or its text's: a font, text size, line height or letter spacing of its own, or the \`font\` shorthand; a size in \`em\` is flagged too (page-format.md, "Theme values, or a value of its own").`,
	},
	'require-channel-fallback': {
		type: 'problem',
		description: `In any CSS: \`var(--sf-gap)\` or \`var(--sf-padding)\` with no fallback as part of a larger value, such as \`calc(var(--sf-padding) + 1rem)\`; on its own, \`var(--sf-padding)\` is fine (spacing.md, "Layout channels").`,
	},
	'require-icon-name': {
		type: 'problem',
		description: `An icon with no name (\`aria-label\`) in a link, button, heading, list item or table cell that has nothing else for a screen reader to read (page-format.md, "Icons").`,
	},
	'require-picture-description': {
		type: 'problem',
		description: `A picture with no description (\`alt\`); an empty one says it's only decoration (page-format.md, "Pictures").`,
	},
	'require-picture-size': {
		type: 'problem',
		description: `A picture with no size of its own: no width and height in its HTML, no aspect ratio with a fit, and not the only block of a frame with both (layout.md, "Layout primitives", "A picture's space before it loads").`,
	},
	'valid-heading-class': {
		type: 'problem',
		description: `An \`sf-heading-*\` class on an element that isn't a heading (h1–h6), or two on one heading (text.md, "Headings").`,
	},
} as const satisfies Record<string, { type: 'problem' | 'suggestion'; description: string }>

export type ValidatorRuleName = keyof typeof VALIDATOR_RULES
