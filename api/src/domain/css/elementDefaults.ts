// Page-wide base styles read from the theme's tokens: the page's colours and type, and the
// focus ring. A theme's own sf-element rules win over the base look, which has no specificity;
// themes also override via sf-bundle or higher.
//   The base look goes on the page and every themed element (`baseLookOn`, from the generator),
// as each starts as a page in its theme: inherited values are passed down finished, so a themed
// element works them out again from its own tokens.
export const elementDefaults = (baseLookOn: string): string => `@layer sf-element {
	${baseLookOn} {
		color: rgb(var(--sf-fg_primary));
		background-color: rgb(var(--sf-surface_page));
		font-family: var(--sf-font-1);
		font-size: var(--sf-text-base);
		line-height: var(--sf-leading-relaxed);
	}
	/* Keyboard focus: a ring in the text colour, against the element. An element with a line
	   shows it with the line's own rules (docs/design-system/themes/root-theme/parts.md,
	   "Keyboard focus"). A look that shows focus another way sets the ring's alpha to 0, which
	   forced colours still draws. */
	*:focus-visible {
		outline: var(--sf-stroke-2) solid rgb(var(--sf-fg_primary) / var(--sfx-ring-alpha, 1));
	}
}`
