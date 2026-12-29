// The platform's public client entry: what a site imports, but for its start (start.ts), and
// starts nothing (docs/sites.md). A site's type check reads the platform's code through here, so it
// brings the platform's own types: its built-in modules (the docs).
//
// docs/site-reference.md is made from it (`pnpm docs:lists`, test/siteReference.mjs): TypeDoc
// writes each export from its `/** */` comment, grouped by kind.
/// <reference path="../env.d.ts" />
// The app's own stylesheet, before any component's, whichever entry a site imports first.
import './assets/main.css'

export { accountLinks } from './components/account/accountLinks'
export type { NavItem, NavLink } from './components/navItems'
export type { ComponentData, PropSpec } from './config/editor/editorComponents'
export type { PlatformKeybinding } from './config/platformKeybindings'
export { enumAttr } from './editor/enumAttr'
export { addKeybinding } from './plugins/globalKeyPlugin'
export type { SiteRoute } from './router/routes'
export { showConfirm, showPrompt } from './services/promptModal'
export { hasRole, signIn, signOut, signedIn, whenSignInKnown } from './services/session'
export { notify } from './services/toast'
export { useSiteData, type SiteData } from './siteData/siteData'
export type { SiteSettings } from './siteSettings'
export { useDarkModeStore } from './stores/darkModeStore'
export { usePageThemesStore } from './stores/pageThemesStore'
export { createSiteTrpcClient, trpc } from './trpc'

// Components: TypeDoc can't read a .vue file, so each is @hidden from it, and the reference's
// Components part is made by vue-component-meta, from each component's comments.
/** @hidden */
export { default as BasicFooter } from './components/BasicFooter.vue'
/** @hidden */
export { default as DarkModeSwitch } from './components/DarkModeSwitch.vue'
/** @hidden */
export { default as StackableSheet } from './components/layout/StackableSheet.vue'
/** @hidden */
export { default as SfChip } from './components/SfChip.vue'
/** @hidden */
export { default as SiteNav } from './components/SiteNav.vue'
/** @hidden */
export { default as SfButton } from './components/ui/SfButton.vue'
/** @hidden */
export { default as SfIconButton } from './components/ui/SfIconButton.vue'
/** @hidden */
export { default as SfPageShell } from './components/ui/SfPageShell.vue'
/** @hidden */
export { default as SfPopover } from './components/ui/SfPopover.vue'
