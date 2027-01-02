import type { AnyRouter } from '@trpc/server'
import { mergeRouters, router } from '../config/trpc.js'
import { accountRouter } from './account/router.js'
import { drawingsRouter } from './drawings/router.js'
import { adminEmailRouter } from './email/router.js'
import { adminHostingRouter } from './hosting/router.js'
import { adminLogsRouter } from './logs/router.js'
import { adminPagesRouter, publicPagesRouter } from './pages/router.js'
import { adminPicturesRouter } from './pictures/router.js'
import { sessionRouter } from './session/router.js'
import { adminSiteDataRouter, publicSiteDataRouter } from './siteData/router.js'
import { siteDesignRouter } from './siteDesign/router.js'
import { adminTagsRouter, publicTagsRouter } from './tags/router.js'
import { themesRouter } from './themes/router.js'

const appRouter = router({
	session: sessionRouter,

	account: accountRouter,

	publicPages: publicPagesRouter,

	adminPages: adminPagesRouter,

	adminPictures: adminPicturesRouter,

	publicTags: publicTagsRouter,

	adminTags: adminTagsRouter,

	publicSiteData: publicSiteDataRouter,

	adminSiteData: adminSiteDataRouter,

	themes: themesRouter,

	siteDesign: siteDesignRouter,

	drawings: drawingsRouter,

	adminLogs: adminLogsRouter,
	adminHosting: adminHostingRouter,

	adminEmail: adminEmailRouter,
})

export { appRouter }
export type AppRouter = typeof appRouter

/** A site's own calls joined to the platform's, as its server joins them (createSiteServer). */
export type JoinedCalls<SiteCalls extends AnyRouter> = ReturnType<
	typeof mergeRouters<[AppRouter, SiteCalls]>
>

// The interfaces among the answers, which the client's types must name: it can import only this
// module.
export type { AccountProfile } from '../auth/provider.js'
export type { SiteData } from '../domain/siteData/entries.js'
export type { EmailState, EmailWaiting } from '../email/sender.js'
export type { KeyProblem } from '../hosting/index.js'
export type { LogRow } from '../logs/rows.js'
