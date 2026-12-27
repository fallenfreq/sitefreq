// The platform server's types as a site meets them: see src/platformTypes.test-d.ts.
import { createSiteServer } from '@sitefreq/api/server'
import { expectTypeOf } from 'expect-type'

// @ts-expect-error A site's own calls are a tRPC router.
createSiteServer({ calls: 1 })

expectTypeOf(createSiteServer).returns.not.toBeAny()
expectTypeOf<ReturnType<typeof createSiteServer>['fetch']>().not.toBeAny()
