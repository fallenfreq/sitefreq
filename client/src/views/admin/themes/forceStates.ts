import { STYLESHEET_PATH } from '@sitefreq/shared/stylesheet'

// The theme states page shows hover, pressed and focus on many elements at once, which a pointer or
// focus can't: each is on one element at a time. As Storybook's pseudo-states add-on does, it
// rewrites the browser's copy of the site's stylesheet so each of those pseudo-classes also matches
// a page-only class (`:hover` becomes `:is(:hover, .forced-hover)`). `:is()` weighs what the
// pseudo-class weighs and the rule stays where it is, in its layer and scope, so it ranks as before,
// and the real state still works. Nothing stored changes; the rewritten rules stay until the page
// is loaded again, which is harmless, as nothing else wears the classes.

/** Each state a pointer or focus puts an element in, and the class that stands for it here. */
export const FORCED_CLASS = {
	hover: 'forced-hover',
	active: 'forced-active',
	'focus-within': 'forced-focus-within',
	'focus-visible': 'forced-focus-visible',
} as const

export type ForcedState = keyof typeof FORCED_CLASS

const PSEUDO = /:(hover|active|focus-within|focus-visible)(?![\w-])/g

// The selector with each of those pseudo-classes also matching its class.
export function forcedSelector(selector: string): string {
	return selector.replace(
		PSEUDO,
		(pseudo, state: ForcedState) => `:is(${pseudo}, .${FORCED_CLASS[state]})`,
	)
}

const rewritten = new WeakSet<CSSStyleSheet>()

// Every style rule in a list, through layers, scopes, media, container and supports blocks and
// nesting.
function rewriteRules(rules: CSSRuleList): void {
	for (const rule of rules) {
		if (rule instanceof CSSStyleRule) {
			const forced = forcedSelector(rule.selectorText)
			if (forced !== rule.selectorText) rule.selectorText = forced
		}
		if ('cssRules' in rule && rule.cssRules instanceof CSSRuleList) rewriteRules(rule.cssRules)
	}
}

function rewriteSheet(sheet: CSSStyleSheet | null): boolean {
	if (!sheet || rewritten.has(sheet)) return false
	rewriteRules(sheet.cssRules)
	rewritten.add(sheet)
	return true
}

const siteStylesheetLinks = () =>
	document.querySelectorAll<HTMLLinkElement>(`link[rel="stylesheet"][href="${STYLESHEET_PATH}"]`)

/**
 * Rewrites the site's stylesheet now, and again each time an admin's rebuild puts a new one in
 * place (it swaps the link, with no event of its own). Calls `changed` after each rewrite once the
 * page is showing. Returns a function that stops watching.
 */
export function forceStates(changed: () => void): () => void {
	const rewriteLink = (link: HTMLLinkElement) => {
		if (rewriteSheet(link.sheet)) changed()
		else if (!link.sheet)
			link.addEventListener('load', () => rewriteSheet(link.sheet) && changed(), {
				once: true,
			})
	}
	for (const link of siteStylesheetLinks()) rewriteLink(link)
	const watch = new MutationObserver((records) => {
		for (const { addedNodes } of records)
			for (const node of addedNodes)
				if (
					node instanceof HTMLLinkElement
					&& node.rel === 'stylesheet'
					&& node.matches(`[href="${STYLESHEET_PATH}"]`)
				)
					rewriteLink(node)
	})
	watch.observe(document.head, { childList: true })
	return () => watch.disconnect()
}
