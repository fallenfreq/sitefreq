// What the server writes in a page's document and the app reads back as it starts (T-279).

/** The nonce the build writes on the page's scripts (Vite's `html.cspNonce`), which the server
 * swaps for each answer's own. */
export const NONCE_PLACEHOLDER = 'sitefreq-nonce'

/** The attribute on the app's element when it holds the page drawn ahead of time, for the app to
 * take over rather than draw again. */
export const SERVER_DRAWN_ATTRIBUTE = 'data-server-drawn'

/** The id of the `<script type="application/json">` holding the data a drawn page was drawn from:
 * its reads under their query keys, and the themes it was drawn with. */
export const PAGE_DATA_ID = 'sitefreq-page-data'

/** The id of the `<script type="application/json">` holding the site's saved data (its title, its
 * menu), in every page the server answers. */
export const SITE_DATA_ID = 'sitefreq-site-data'

/** The id of the `<script type="application/json">` holding the site's default page frame (T-300), or
 * null where it has none, in every page the server answers. */
export const DEFAULT_FRAME_ID = 'sitefreq-default-frame'

/** The name of the `<meta>` holding the site's own address (`https://example.com`), which the app's
 * pages make their canonical addresses with, as the server's answer does: one address, whichever
 * one the page was opened at. */
export const SITE_ORIGIN_META_NAME = 'sitefreq-site-origin'
