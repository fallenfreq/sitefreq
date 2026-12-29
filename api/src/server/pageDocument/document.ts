// A page document (T-279): the site's page with this answer's nonce, security policy, head tags
// (title, canonical address, Open Graph) and the site's own address, and for a page drawn ahead of
// time, its drawing in the app's element and the data it was drawn from. One pass of Workers' HTML
// rewriter over the site's page.
import {
	NONCE_PLACEHOLDER,
	PAGE_DATA_ID,
	SERVER_DRAWN_ATTRIBUTE,
	SITE_DATA_ID,
} from '@sitefreq/shared/pageDocument'
import superjson from 'superjson'
import { DRAWING_END_MARK } from '../../domain/drawingCut.js'
import type { SiteData } from '../../domain/siteData/entries.js'
import type { PublicPageHead } from '../../routes/publicPageHead.js'
import { headTags, siteOriginTag } from './headTags.js'

/** A drawing to answer with, and the data it was drawn from. */
export interface DrawnPage {
	/** The drawing, joined, which the server's check found to be body content only. */
	html: string
	/** The data it was drawn from, as JSON (superjson's). */
	pageData: string
}

/** What a page document is made with. */
export interface PageDocumentParts {
	/** The answer's own nonce, for its scripts. */
	nonce: string
	/** The answer's Content Security Policy. */
	policy: string
	head: PublicPageHead
	/** The site's own address (`https://example.com`). */
	siteOrigin: string
	/** The site's saved data, which the header and footer show; none if it couldn't be read, and the
	 * app then asks for it. */
	siteData: SiteData | null
	/** 404 where the address names nothing published. */
	status: 200 | 404
	drawn?: DrawnPage
	/** A HEAD request's answer has the headers alone. */
	headersOnly: boolean
}

/** A fresh random nonce, as the policy's spec asks: 128 bits, in base64. */
export function newNonce(): string {
	return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
}

// JSON for the app to read as it starts. In the head, so a drawing that went wrong can't swallow it.
// `<` escaped, so nothing in it can end the script.
const dataScript = (id: string, json: string) =>
	`<script type="application/json" id="${id}">${json.replaceAll('<', '\\u003c')}</script>`

/** The page document. Never cached unchecked: each answer has its own nonce, and its page data
 * changes with the rows. `no-cache`, not `no-store`, so Back and Forward can keep the page. */
export function pageDocument(shell: string, parts: PageDocumentParts): Response {
	const { nonce, siteData, drawn } = parts
	const rewriter = new HTMLRewriter()
		.on('[nonce]', {
			element(element) {
				if (element.getAttribute('nonce') === NONCE_PLACEHOLDER)
					element.setAttribute('nonce', nonce)
			},
		})
		// The site's own title, which the answer's replaces.
		.on('head title', {
			element(title) {
				title.remove()
			},
		})
		.on('head', {
			element(head) {
				head.append(headTags(parts.head) + siteOriginTag(parts.siteOrigin), { html: true })
				if (siteData)
					head.append(dataScript(SITE_DATA_ID, superjson.stringify(siteData)), {
						html: true,
					})
				if (drawn) head.append(dataScript(PAGE_DATA_ID, drawn.pageData), { html: true })
			},
		})
	if (drawn)
		rewriter.on('#app', {
			element(app) {
				app.setAttribute(SERVER_DRAWN_ATTRIBUTE, '')
				app.setInnerContent(`${drawn.html}<!--${DRAWING_END_MARK}-->`, { html: true })
			},
		})
	const headers = {
		'Content-Type': 'text/html; charset=utf-8',
		'Content-Security-Policy': parts.policy,
		'Cache-Control': 'private, no-cache',
	}
	const body = parts.headersOnly ? null : rewriter.transform(new Response(shell)).body
	return new Response(body, { status: parts.status, headers })
}
