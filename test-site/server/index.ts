// The test site's server: the platform's, with the test site's calls.
import { createSiteServer } from '@sitefreq/api/server'
import { testSiteCalls } from './calls.ts'

export default createSiteServer({ calls: testSiteCalls })
