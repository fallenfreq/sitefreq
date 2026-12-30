// What an address is to the server (T-303): matched with the app's own routes, the platform's and
// the site's, which the site's build writes among its files (APP_ROUTES_FILE), so the server ranks
// an address as the app's router does. A made page is at `/<slug>`, its slug of one part or
// several (`/about/team`), below any fixed address: where a code page and a made page have the
// same address, the code page wins, here as in the app. A page's slug is refused where it's written if its address is taken (`takenBy`).
import {
	APP_ROUTES_FILE,
	type AppRouteRecord,
	type AppRoutesFileContent,
	NOT_FOUND_PATH,
	SERVER_WORDS,
} from '@sitefreq/shared/appRoutes'
import { slugCase, slugParts } from '@sitefreq/shared/slug'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import { z } from 'zod'
import { HOME_SLUG, publicPagePaths, slugOfParts } from '../routes/publicPageReads.js'
import { publicPageAddresses } from './siteAddresses.js'

// Cloudflare's static files send `/index` to `/`, from the site's index.html, before the server
// is asked.
const SITE_FILES_WORD = 'index'

type Owner = AppRouteRecord['owner']

/** What the server makes of an address. */
export type AppAddress =
	| { kind: 'home' }
	| { kind: 'page' | 'collection'; slug: string }
	/** Any other page of the app's, the platform's or the site's. */
	| { kind: 'app'; owner: Owner }
	/** No page: the app's not-found route is all that matches it. */
	| { kind: 'none' }

/** An address a slug can't have, and whose it is. */
export interface TakenAddress {
	address: string
	owner: Owner
}

export interface AppAddresses {
	/** What an address (a URL's pathname, as sent) is. */
	resolve: (pathname: string) => AppAddress
	/** The address a page with this slug would find taken; none when it's free. */
	takenBy: (slug: string) => TakenAddress | undefined
}

// The file as the build writes it.
const appRouteRecord: z.ZodType<AppRouteRecord> = z
	.object({
		path: z.string(),
		owner: z.enum(['platform', 'site']),
		sensitive: z.boolean().exactOptional(),
		strict: z.boolean().exactOptional(),
		end: z.boolean().exactOptional(),
		get children() {
			return z.array(appRouteRecord).exactOptional()
		},
	})
	// A field the build writes that this doesn't read fails, rather than being dropped unseen.
	.strict()

const appRoutesFileContent: z.ZodType<AppRoutesFileContent> = z
	.object({ platformParts: z.array(z.string()), routes: z.array(appRouteRecord) })
	.strict()

const isOwner = (value: unknown): value is Owner => value === 'platform' || value === 'site'

// A route as Vue Router takes it, with whose it is in its meta.
function routeOf({
	path,
	owner,
	sensitive,
	strict,
	end,
	children,
}: AppRouteRecord): RouteRecordRaw {
	const matching = {
		...(sensitive === undefined ? {} : { sensitive }),
		...(strict === undefined ? {} : { strict }),
		...(end === undefined ? {} : { end }),
	}
	const record = { path, component: {}, meta: { owner }, ...matching }
	return children ? { ...record, children: children.map(routeOf) } : record
}

/** The app's addresses, from its routes as the build wrote them. */
export function appAddresses({ platformParts, routes }: AppRoutesFileContent): AppAddresses {
	const router = createRouter({
		history: createMemoryHistory(),
		// The app's not-found route among them matches whatever the others don't.
		routes: routes.map(routeOf),
	})
	// The platform owns every address under its routes' first parts (T-154), and the server's.
	const platformWords = new Set([
		...platformParts,
		...Object.values(SERVER_WORDS),
		SITE_FILES_WORD,
	])

	function resolve(pathname: string): AppAddress {
		const { matched, params } = router.resolve(pathname)
		const top = matched[0]
		const owner = top?.meta['owner']
		if (!isOwner(owner)) return { kind: 'none' }
		if (owner === 'platform')
			switch (top?.path) {
				case publicPagePaths.home:
					return { kind: 'home' }
				case publicPagePaths.page:
					return { kind: 'page', slug: slugOfParts(params['slug']) }
				case publicPagePaths.collection:
					return { kind: 'collection', slug: slugOfParts(params['collectionSlug']) }
				case NOT_FOUND_PATH:
					return { kind: 'none' }
			}
		return { kind: 'app', owner }
	}

	function takenBy(slug: string): TakenAddress | undefined {
		const whole = slugCase(slug)
		const address = `/${whole}`
		// The platform has every address under its first parts (`admin/team`); a site's route only
		// those it matches (`contact/team` is free beside `/contact`).
		if (platformWords.has(slugParts(whole)[0] ?? '')) return { address, owner: 'platform' }
		// The home page's own address is `/`; its slug is free.
		if (whole === HOME_SLUG) return undefined
		// As a browser sends it: encoded, as the app writes a page's address.
		const found = resolve(publicPageAddresses.page(whole))
		if (found.kind === 'page' || found.kind === 'none') return undefined
		return { address, owner: found.kind === 'app' ? found.owner : 'platform' }
	}

	return { resolve, takenBy }
}

/** What's said when a page's slug is taken. */
export const addressTakenMessage = ({ address, owner }: TakenAddress) =>
	owner === 'site'
		? `The address ${address} is one of the site's own pages: choose another`
		: `The address ${address} is the platform's: choose another`

let known: Promise<AppAddresses> | undefined

/** The app's addresses, from the file the build wrote among the site's files. Read once per server
 * instance, as the files can't change while it runs (stamp.ts). A file that can't be read is an
 * error, and is read again next time. */
export function readAppAddresses(assets: Fetcher): Promise<AppAddresses> {
	known ??= (async () => {
		// The files ignore the address's host.
		const answer = await assets.fetch(`https://assets.local/${APP_ROUTES_FILE}`)
		if (!answer.ok)
			throw new Error(
				`The app's routes (/${APP_ROUTES_FILE}) can't be read (${answer.status}): was the site built?`,
			)
		return appAddresses(appRoutesFileContent.parse(await answer.json()))
	})()
	known.catch(() => void (known = undefined))
	return known
}
