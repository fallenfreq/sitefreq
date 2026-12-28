// A public page's head (T-279): its title, its canonical address and its Open Graph tags, made from
// its route's reads (publicPageReads.ts) and the site's title. One function, so the server's answer
// and the app, which keeps the head in step as pages change, write the same. Its shape is the one
// Vue's head managers take (`useHead`).
import { HOME_SLUG, type PublicPageReadOutputs } from './publicPageReads.js'

type ReadPage = Pick<NonNullable<PublicPageReadOutputs['page']>, 'name' | 'slug' | 'imageUrl'>
type ReadCollection = Pick<
	NonNullable<PublicPageReadOutputs['collection']>,
	'name' | 'slug' | 'published'
>

/** What a public page's head is made from: its route's reads, null where they found nothing. */
export type PublicPageHeadReads =
	/** A page, at home or at its own address. */
	| { route: 'page'; page: ReadPage | null }
	| {
			route: 'collection'
			collection: ReadCollection | null
			/** Its cards' pages; none while they aren't known. */
			collectionPages: readonly ReadPage[] | undefined
			/** The page its address opens over it (`?open=`); none if it opens none. */
			open: string | null
	  }
	/** Any other address, whose head is the site's title. */
	| { route: 'other' }

/** A page's head, as `useHead` takes it. */
export interface PublicPageHead {
	title: string
	link: { rel: 'canonical'; href: string }[]
	meta: { property: string; content: string }[]
}

/** The site's settings a head is made with. */
export interface PublicPageHeadSite {
	/** The site's title. */
	title: string
	/** The site's own address (`https://example.com`), which its canonical addresses are made with. */
	origin: string
}

// The page's own address: the home page's is `/`.
const pagePath = (slug: string) => (slug === HOME_SLUG ? '/' : `/preview/${slug}`)

/** A public page's head: titled `Page name · Site title`, and the site's title alone at home or
 * where its reads found nothing. */
export function publicPageHead(
	reads: PublicPageHeadReads,
	site: PublicPageHeadSite,
): PublicPageHead {
	const described = whatItDescribes(reads)
	if (!described) return { title: site.title, link: [], meta: [] }
	const { name, path, image, type } = described
	const url = new URL(path, site.origin).href
	const title = name === null ? site.title : `${name} · ${site.title}`
	return {
		title,
		link: [{ rel: 'canonical', href: url }],
		meta: [
			{ property: 'og:title', content: name ?? site.title },
			{ property: 'og:url', content: url },
			...(image ? [{ property: 'og:image', content: new URL(image, site.origin).href }] : []),
			{ property: 'og:site_name', content: site.title },
			{ property: 'og:type', content: type },
		],
	}
}

// What the head describes: a name (none at home, which the site's title names), its address, its
// picture and its kind.
function whatItDescribes(reads: PublicPageHeadReads): {
	name: string | null
	path: string
	image: string | null
	type: 'website' | 'article'
} | null {
	switch (reads.route) {
		case 'other':
			return null
		case 'page': {
			const { page } = reads
			if (!page) return null
			// The home page at any address: the site's title names it.
			if (page.slug === HOME_SLUG)
				return { name: null, path: '/', image: page.imageUrl, type: 'website' }
			return {
				name: page.name,
				path: pagePath(page.slug),
				image: page.imageUrl,
				type: 'article',
			}
		}
		case 'collection': {
			const { collection, collectionPages, open } = reads
			// An unpublished collection is nothing to a visitor.
			if (!collection?.published) return null
			// A page it opens is described as at its own address, when it's one of the collection's.
			const opened =
				open === null ? undefined : collectionPages?.find(({ slug }) => slug === open)
			if (opened)
				return {
					name: opened.name,
					path: pagePath(opened.slug),
					image: opened.imageUrl,
					type: 'article',
				}
			return {
				name: collection.name,
				path: `/c/${collection.slug}`,
				image: null,
				type: 'website',
			}
		}
	}
}
