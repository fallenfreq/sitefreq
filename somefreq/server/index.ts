// Somefreq's server: the platform's, with Somefreq's settings (wrangler.toml names this file).
import { createSiteServer } from '@sitefreq/api/server'
import { siteTitle } from '../src/siteTitle.ts'
import { somefreqCalls } from './calls.ts'

export default createSiteServer({
	title: siteTitle,
	calls: somefreqCalls,
	// Google's map (src/views/demo/GoogleMap.vue), as Google's guide to a strict policy lists for it:
	// it evaluates code, starts scripts and workers from blobs, and shows frames from google.com. For
	// pages loaded signed in only, as only they can open the map (its route needs sign-in).
	policySources: {
		forSignedIn: {
			'script-src': ["'unsafe-eval'", 'blob:'],
			'worker-src': ['blob:'],
			'frame-src': ['https://*.google.com'],
		},
	},
})
