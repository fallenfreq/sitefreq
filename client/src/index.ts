// The platform's public client entry: what a site imports, and all it imports.
// A site's type check reads the platform's code through here, so it brings the platform's own
// types: the components its templates use without importing them, and its built-in modules.
/// <reference path="../components.d.ts" />
/// <reference path="../env.d.ts" />
export { accountLinks } from './components/account/accountLinks'
export { default as BasicFooter } from './components/BasicFooter.vue'
export { default as DarkModeSwitch } from './components/DarkModeSwitch.vue'
export { default as StackableSheet } from './components/layout/StackableSheet.vue'
export type { NavItem, NavLink } from './components/navItems'
export { default as SfChip } from './components/SfChip.vue'
export { default as SiteNav } from './components/SiteNav.vue'
export { default as SfButton } from './components/ui/SfButton.vue'
export { default as SfIconButton } from './components/ui/SfIconButton.vue'
export { default as SfPageShell } from './components/ui/SfPageShell.vue'
export { createSiteApp, type SiteSettings } from './createSiteApp'
export { addKeyCombo } from './plugins/globalKeyPlugin'
export { showConfirm, showPrompt } from './services/promptModal'
export { hasRole, signIn, signOut, signedIn, whenSignInKnown } from './services/session'
export { notify } from './services/toast'
export { useDarkModeStore } from './stores/darkModeStore'
export { trpc } from './trpc'
