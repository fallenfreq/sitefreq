// The test site's server: the platform's, with the test site's title and calls.
import { createSiteServer } from '@sitefreq/api/server'
import { siteTitle } from '../src/siteTitle.ts'
import { testSiteCalls } from './calls.ts'

export default createSiteServer({ title: siteTitle, calls: testSiteCalls })
