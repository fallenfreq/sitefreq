// The test site's server: the platform's, with the test site's title.
import { createSiteServer } from '@sitefreq/api/server'
import { siteTitle } from '../src/siteTitle.ts'

export default createSiteServer({ title: siteTitle })
