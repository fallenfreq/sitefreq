// Fixed CSS for what the design system's elements and classes do, the same under every theme:
// behaviour and placing, not looks (T-185's "Leaves the theme for fixed CSS"). A theme draws the
// lines these place by setting the divider (`--sf-divider`).

// In the lowest of the theme layers, so a theme's rules in a higher layer win. In this layer these
// selectors outrank a theme's plain element rule, so a theme sizing its fields through `input.sf`
// doesn't resize checkboxes. A box's place among others (its margin) is the page's flow: by the
// spec a theme sets margins only on its own decorations (checked at install, T-180).
export const SF_FIXED = `@layer sf-element {
	/* A line under every row of a table but its last, the header row's included. */
	:where(table.sf) :where(tr:not(:last-child), :is(thead, tbody, tfoot):not(:last-child) > tr) > :where(td, th) {
		border-bottom: var(--sf-divider);
	}
	/* Checkboxes and radios are sized from the text around them. */
	input.sf:is([type="checkbox"], [type="radio"]) {
		width: 1em;
		height: 1em;
	}
	/* A badge or count over a box overhangs its corner, held to two sides, so it moves out only on
	   those. A count overhangs sideways only, as one in a bar at the top of the screen has only the
	   bar's room above it. */
	.sf-badge.sf-is-overlay {
		margin: -0.125rem;
	}
	.sf-counter.sf-is-overlay {
		margin: 0 -0.5rem;
	}
	/* A swatch that can be pressed keeps room all round for the gap its line and focus ring stand
	   apart by, so they stay off the next swatch. */
	button.sf-swatch {
		margin: var(--sf-stroke-2);
	}
}`

// A line between a layout's children, written with the theme rules of its class's layer so it
// reaches blocks the editor holds in a content box and skips hidden ones, as they do
// (generateCss.ts, emitRichLayer).
export const BETWEEN_CHILDREN: readonly {
	className: string
	selector: string
	declarations: [string, string][]
}[] = [
	{
		className: 'sf-divide-y',
		selector: '.sf-divide-y > * + *',
		declarations: [['border-top', 'var(--sf-divider)']],
	},
	{
		className: 'sf-divide-x',
		selector: '.sf-divide-x > * + *',
		declarations: [['border-left', 'var(--sf-divider)']],
	},
]
