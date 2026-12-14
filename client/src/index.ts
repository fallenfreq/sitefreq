// The platform's public client entry: what a site imports, and all it imports (docs/sites.md).
// A site's type check reads the platform's code through here, so it brings the platform's own
// types: its built-in modules (the docs).
//
// docs/site-reference.md is made from it (`pnpm docs:lists`): a `//` line just above an export
// starts a group, its heading, and each export's `/** */` comment is its entry.
/// <reference path="../env.d.ts" />

// Startup and settings
export { createSiteApp } from './createSiteApp'
export type { SiteRoute } from './router/routes'
export { useSiteSettings, type SiteSettings, type StartedSiteSettings } from './siteSettings'

// Page components
export type { ComponentData, PropSpec } from './config/editor/editorComponents'
export { enumAttr } from './editor/enumAttr'

// Nav and signing in
export { accountLinks } from './components/account/accountLinks'
export type { NavItem, NavLink } from './components/navItems'
export { default as SiteNav } from './components/SiteNav.vue'
export { hasRole, signIn, signOut, signedIn, whenSignInKnown } from './services/session'

// Parts to draw
export { default as BasicFooter } from './components/BasicFooter.vue'
export { default as DarkModeSwitch } from './components/DarkModeSwitch.vue'
export { default as StackableSheet } from './components/layout/StackableSheet.vue'
export { default as SfChip } from './components/SfChip.vue'
export { default as SfButton } from './components/ui/SfButton.vue'
export { default as SfIconButton } from './components/ui/SfIconButton.vue'
export { default as SfPageShell } from './components/ui/SfPageShell.vue'

// Asking and telling
export { showConfirm, showPrompt } from './services/promptModal'
export { notify } from './services/toast'

// The API
export { createSiteTrpcClient, trpc } from './trpc'

// Keys and dark mode
export { addKeyCombo } from './plugins/globalKeyPlugin'
export { useDarkModeStore } from './stores/darkModeStore'
