import { type Component, h } from 'vue'
import MaterialIcon from './ui/MaterialIcon.vue'

/** A link or command in SiteNav. Give it exactly one of `to` or `action`. */
export interface NavLink {
	/** Its words. Always required: an icon-only item uses them as its name and tooltip. */
	title: string
	/**
	 * A Material Symbols name, or a component that draws the icon itself (e.g. one that shows
	 * whether you're signed in). Wrap a component in `markRaw`. For sight only: a screen reader
	 * hears the title alone, so what the icon shows, such as a basket's count, goes in the title
	 * too. A component is hidden by passing it `aria-hidden`, so it needs a single root element,
	 * with Vue's fallthrough attributes left on, as they are by default.
	 */
	icon?: string | Component
	/** The address it goes to, a page's (`/about`) or another site's: a link. */
	to?: string
	/** What it does when chosen: a command. */
	action?: () => void
}

/**
 * A top-level SiteNav entry: a NavLink, or a group of them that opens as a dropdown. Groups go
 * one level deep: a site's main nav stays short, and deeper structure belongs to the section
 * itself.
 */
export interface NavItem extends NavLink {
	/** The group's links: with them, it's a group. */
	children?: NavLink[]
	/** Stays in the bar at every width instead of moving into the narrow menu. */
	alwaysShown?: boolean
	/** Shows only the icon in the bar. */
	iconOnly?: boolean
}

// Draws an item's icon, whichever form it came in. Hidden from screen readers, one that draws itself
// too: the item's title is its name.
export const NavIcon = ({ icon }: { icon?: string | Component | undefined }) =>
	!icon
		? null
		: typeof icon === 'string'
			? h(MaterialIcon, () => icon)
			: h(icon, { 'aria-hidden': 'true' })
NavIcon.props = ['icon']
