// The stamp of the build that made a site's files, so the server and an open page can tell the
// release that built the stored stylesheet from their own (T-201's "The stamp"). The build writes
// it in this file among the built files, for the server, and in this meta tag of the page's HTML.
export const STAMP_FILE = 'sitefreq-stamp.txt'
export const STAMP_META = 'sitefreq-stamp'
