// The test site's calls and the platform's, from the browser: the list its server joins
// (server/index.ts).
import { createSiteTrpcClient } from '@sitefreq/client'
import type { testSiteCalls } from '../server/calls.ts'

export const trpc = createSiteTrpcClient<typeof testSiteCalls>()
