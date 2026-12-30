// The first load's names, which each page's first script uses before the app is there
// (client/build/sitefreq.ts), and the app after it (client/src/start.ts, services/errors.ts).

/** What a page says when the app's code couldn't load: the site's page before the app starts, a toast after. */
export const COULD_NOT_LOAD = "This page couldn't load. Refresh to try again."

/** What the site's page says while it reloads by itself, from its second reload on. */
export const BEING_UPDATED = 'This page is being updated. Trying again…'

/** What sessionStorage holds the page's reloads under, as JSON: when the first and the latest failed, and how many. */
export const FIRST_LOAD_ROUND_KEPT_AS = 'firstLoadRound'

/** The id of what a site's page says until the app starts ("Loading…"), where those words go. */
export const APP_LOADING_ID = 'app-loading'
