import type { NavLink } from '#/components/navItems'
import { hasRole, signedIn, signOut } from '#/services/session'
import { computed } from 'vue'

/**
 * The account links someone sees, following sign-in, as a computed list of NavLinks: "Log in";
 * or Account, Admin for an admin, and Sign out. SiteNav draws them in its account button, and a
 * site's own nav can draw them its own way. They decide only what shows: the router and the
 * server still refuse a protected address visited directly.
 * @category Nav and signing in
 */
export const accountLinks = computed<NavLink[]>(() =>
	signedIn.value
		? [
				{ title: 'Account', icon: 'account_circle', to: '/account' },
				...(hasRole('admin') ? [{ title: 'Admin', icon: 'settings', to: '/admin' }] : []),
				{ title: 'Sign out', icon: 'exit_to_app', action: signOut },
			]
		: [{ title: 'Log in', icon: 'person', to: '/account' }],
)
