// A page's head as HTML, for its answer: its title and its tags (publicPageHead.ts).
import { SITE_ORIGIN_META_NAME } from '@sitefreq/shared/pageDocument'
import type { PublicPageHead } from '../../routes/publicPageHead.js'

const escaped = (text: string) =>
	text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')

/** The head's title and tags as HTML. */
export function headTags({ title, link, meta }: PublicPageHead): string {
	return [
		`<title>${escaped(title)}</title>`,
		...link.map(({ rel, href }) => `<link rel="${escaped(rel)}" href="${escaped(href)}">`),
		...meta.map(
			({ property, content }) =>
				`<meta property="${escaped(property)}" content="${escaped(content)}">`,
		),
	].join('')
}

/** The site's own address, for the app's pages' heads. */
export const siteOriginTag = (origin: string) =>
	`<meta name="${SITE_ORIGIN_META_NAME}" content="${escaped(origin)}">`
