import type { ComponentData } from '#/config/editor/editorComponents'
import type { SiteRoute } from '#/router/routes'

/** What a site hands the platform at startup. Each is optional; a change needs a rebuild. */
export interface SiteSettings {
	/**
	 * The site's own page components, after the platform's, a nav or footer of its own among them: a page
	 * frame holds them as any block (docs/sites.md, "Its page frames"). Without it, the platform's only.
	 */
	components?: readonly ComponentData[]
	/**
	 * The site's own pages and redirects. Their addresses can't start with a first part the
	 * platform's pages use, nor one the server answers itself (`/trpc`, `/auth`…). One wins over a
	 * made page at the same address. The site's build reads them in Node (docs/sites.md, "Its
	 * settings"). Without it, the platform's only.
	 */
	routes?: readonly SiteRoute[]
}
