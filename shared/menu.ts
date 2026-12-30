// A menu's links and groups, one level deep, as a nav draws them: the main menu, an entry of the site's saved
// data (api/src/domain/siteData/menu.ts), and the `menu` of a `site-nav` on a page. What each part takes is
// in its comment, read with the type by the site's build (docs/sites.md, "Its page components").

interface Titled {
	/**
	 * some words
	 * @pattern \S
	 */
	title: string
	/**
	 * a Material Symbols name, such as info
	 * @pattern ^[a-z0-9_]+$
	 */
	icon?: string
}

export interface MenuLink extends Titled {
	/**
	 * a page of this site, such as /about, or a whole address, such as https://example.com
	 * @pattern ^(?:/(?![\t\n\r]*[/\\])|[hH][tT][tT][pP][sS]?:|[mM][aA][iI][lL][tT][oO]:|[tT][eE][lL]:)
	 */
	to: string
	children?: never
}

/** Opens its links: it goes nowhere itself. */
export interface MenuGroup extends Titled {
	/** @minItems 1 */
	children: MenuLink[]
	to?: never
}

export type Menu = (MenuLink | MenuGroup)[]
