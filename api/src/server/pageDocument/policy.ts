// A page document's Content Security Policy (T-279): scripts run only by the answer's nonce, and
// what they start ('strict-dynamic'), so a script that reached a stored page can't run. With a
// site's extra sources added to its directives.

/** The directives a site may add sources to. */
export type PolicyDirective = 'script-src' | 'frame-src' | 'worker-src' | 'form-action'

/** Sources to add, by directive. */
export type PolicySources = Partial<Record<PolicyDirective, readonly string[]>>

// The addresses the video block embeds from: TipTap's YouTube node reads YouTube's and its
// no-cookie host's, with or without a subdomain (client/src/config/editor/youtubeExtension.ts).
const VIDEO_FRAMES = [
	'https://youtube.com',
	'https://*.youtube.com',
	'https://youtube-nocookie.com',
	'https://*.youtube-nocookie.com',
]

/** The policy for a document whose scripts carry `nonce`, with each list of extra sources added. */
export function securityPolicy(nonce: string, ...extras: readonly PolicySources[]): string {
	const directives: Record<string, string[]> = {
		'script-src': [`'nonce-${nonce}'`, "'strict-dynamic'"],
		'object-src': ["'none'"],
		'base-uri': ["'none'"],
		'form-action': ["'self'"],
		'frame-src': [...VIDEO_FRAMES],
		// Named, not left to script-src: the drawing realm is a Web Worker, and WebKit has had bugs
		// with 'strict-dynamic' and workers.
		'worker-src': ["'self'"],
	}
	for (const sources of extras)
		for (const [directive, added] of Object.entries(sources))
			directives[directive]?.push(...(added ?? []))
	return Object.entries(directives)
		.map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
		.join('; ')
}
