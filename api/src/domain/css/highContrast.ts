// High contrast (Windows' forced colours): the browser swaps every colour for the person's own,
// drops fills, tints and shadows, and keeps lines and text. These rules keep what must still
// show there: current and selected, the switch's knob, a track's filled part, and colour that is
// the content (a swatch). Everything else is left to the browser, as on most sites
// (docs/design-system/themes/README.md, "High contrast"). The colours are the person's, so a theme
// has nothing to say here: the rules are the app's, for every theme, and hang off what the classes
// mean. In the last layer, so they win over a theme's rules whatever their specificity.
export const HIGH_CONTRAST = `@layer high-contrast {
	@media (forced-colors: active) {
		/* Current and selected: the person's selection colours, as their own lists and tabs show
		   them. The browser would draw a backplate in the background colour behind the text,
		   hiding it on the fill, so it's told to leave the element alone (forced-color-adjust,
		   inherited) and these rules do its job instead, with the selection pair: the fill in
		   Highlight, and all it would draw in the text colour (text, icons, edges, lines) in
		   HighlightText, inside too. Its edge goes clear, so the fill reaches it. Shadows and the
		   glow go, as the browser drops them. Focus is a ring just outside, in the text colour, as
		   it sits on the page. */
		:is(.sf-on-current, .sf-on-selected):not(.sf-thumb, .sf-swatch) {
			forced-color-adjust: none;
			background: Highlight;
			color: HighlightText;
			border-color: transparent;
			outline-color: CanvasText;
			box-shadow: none;
			text-shadow: none;
		}
		:is(.sf-on-current, .sf-on-selected):not(.sf-thumb, .sf-swatch)::before,
		:is(.sf-on-current, .sf-on-selected):not(.sf-thumb, .sf-swatch)::after,
		:is(.sf-on-current, .sf-on-selected):not(.sf-thumb, .sf-swatch) *,
		:is(.sf-on-current, .sf-on-selected):not(.sf-thumb, .sf-swatch) *::before,
		:is(.sf-on-current, .sf-on-selected):not(.sf-thumb, .sf-swatch) *::after {
			color: inherit;
			background: transparent;
			border-color: currentColor;
			outline-color: currentColor;
			text-decoration-color: currentColor;
			box-shadow: none;
			text-shadow: none;
		}
		/* A line lies on the element's edge, over its fill, so it takes its text's colour. Focus,
		   which the line's own ring shows elsewhere, is then a ring outside the line. */
		:is(.sf-on-current, .sf-on-selected):is(.sf-is-error, .sf-is-warning, .sf-on-targeted):not(.sf-thumb, .sf-swatch) {
			outline-color: HighlightText;
		}
		:is(.sf-on-current, .sf-on-selected):is(.sf-is-error, .sf-is-warning, .sf-on-targeted):not(.sf-thumb, .sf-swatch):focus-visible {
			box-shadow:
				0 0 0 calc(var(--sfx-line-gap, 0px) + var(--sfx-line-width, var(--sf-stroke-2))) Canvas,
				0 0 0 calc(var(--sfx-line-gap, 0px) + var(--sfx-line-width, var(--sf-stroke-2)) + var(--sf-stroke-2)) CanvasText;
		}

		/* The switch's knob is drawn in the text colour, so on and off differ; on, it sits on the
		   selection fill, so it takes the selection pair the other way round, and its icon shows. */
		.sf-thumb {
			background: CanvasText;
		}
		.sf-thumb.sf-on-current {
			background: HighlightText;
			color: Highlight;
		}

		/* A frame, or an editor's box that is a field, stands for what's in it, focus included: a
		   ring round it, as a focused field has, unless a line is there, which shows as a field's
		   does. */
		:is(.sf-content-frame, .sf-field):focus-within:not(:focus, .sf-is-error, .sf-is-warning, .sf-on-targeted) {
			outline: var(--sf-stroke-2) solid CanvasText;
		}

		/* A track's filled part, which would vanish with its fill. */
		.sf-track > * {
			background: CanvasText;
		}

		/* A swatch keeps its colour. Its edge and focus take the person's text colour; focus keeps
		   the outline offset and no ring (the ring's shadow would be drawn in the theme's colours).
		   The hover outline isn't drawn, as no hover is here: drawn in the text colour, it looked
		   the same as focus. */
		.sf-swatch {
			forced-color-adjust: none;
			border-color: CanvasText;
		}
		.sf-swatch:focus-visible {
			outline: var(--sf-stroke-2) solid CanvasText;
			outline-offset: var(--sfx-line-gap);
			box-shadow: none;
		}
		.sf-swatch:hover:not(:focus-visible) {
			outline: none;
		}
		/* What a theme draws on a swatch takes the person's colours, so these rules never name it. */
		.sf-swatch::before,
		.sf-swatch::after,
		.sf-swatch * {
			forced-color-adjust: auto;
		}
	}
}
`
