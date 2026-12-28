// The app's routes as the server reads them (T-303), which the site's build writes among its files
// (`sitefreq()`, build/sitefreq.ts): the routes `joinRoutes` makes, each as written, with only what
// Vue Router matches by, and whose it is. The server ranks an address with them as this app does,
// and knows the platform's first parts as this app reads them.
import type { SiteSettings } from '#/siteSettings'
import type { AppRouteRecord, AppRoutesFileContent } from '@sitefreq/shared/appRoutes'
import type { RouteRecordRaw } from 'vue-router'
import { joinRoutes, platformParts, platformRoutes } from './routes'

function recordOf(route: RouteRecordRaw, owner: AppRouteRecord['owner']): AppRouteRecord {
	const { path, sensitive, strict, end, children } = route
	return {
		path,
		owner,
		...(sensitive === undefined ? {} : { sensitive }),
		...(strict === undefined ? {} : { strict }),
		...(end === undefined ? {} : { end }),
		...(children ? { children: children.map((child) => recordOf(child, owner)) } : {}),
	}
}

/** The file's text, for the site's routes (its `routes` setting). */
export function appRoutesFile(settings: Pick<SiteSettings, 'routes'>): string {
	const content: AppRoutesFileContent = {
		platformParts: [...platformParts().keys()],
		routes: joinRoutes(settings.routes).map((route) =>
			recordOf(route, platformRoutes.includes(route) ? 'platform' : 'site'),
		),
	}
	return JSON.stringify(content)
}
