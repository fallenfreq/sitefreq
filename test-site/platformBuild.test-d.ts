// The platform's build setup's types as a site meets them: see src/platformTypes.test-d.ts.
import { sitefreq } from '@sitefreq/client/build'
import { expectTypeOf } from 'expect-type'

// @ts-expect-error It takes no settings.
sitefreq({ port: 8789 })

expectTypeOf(sitefreq).returns.not.toBeAny()
