import type { NavItem } from '#/components/navItems'
import { type RouteParamsGeneric, useRoute, useRouter } from 'vue-router'

// Whether the page is inside one of a group's links, so the group is marked (sf-on-ancestor).
// The rule is Vue Router's own for an active link (useLink's isActive): the link's route is one
// of the page's, and its params are the page's, so /c/branding isn't inside /c/other. Its case
// for a link to a route with an empty-path child is left out: no nav link points at one, and
// routes take no aliases (routes.ts). Call it in setup; the template's calls follow the page.
export const useIsAncestor = () => {
	const route = useRoute()
	const router = useRouter()

	const isInside = (to: string) => {
		const link = router.resolve(to)
		const record = link.matched.at(-1)
		return (
			!!record && route.matched.includes(record) && includesParams(route.params, link.params)
		)
	}

	return (item: NavItem) =>
		!!item.children?.some((child) => child.to !== undefined && isInside(child.to))
}

// Every param of the link's is the page's, a list element by element.
const includesParams = (page: RouteParamsGeneric, link: RouteParamsGeneric) =>
	Object.entries(link).every(([key, value]) => {
		const own = page[key]
		return Array.isArray(value)
			? Array.isArray(own)
					&& own.length === value.length
					&& value.every((v, i) => v === own[i])
			: value === own
	})
