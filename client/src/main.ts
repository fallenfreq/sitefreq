import './assets/main.css'

import { notifyError, notifyNotLoaded } from '@/services/errors'
import { whenSignInKnown } from '@/services/session'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { ScrollRestoration } from 'vue-router/experimental'
import App from './App.vue'
import { joinPageComponents, pageComponentsKey } from './config/editor/pageComponents'
import router from './router'
import { pagePlace } from './router/pagePlace'

import { VueQueryPlugin } from '@tanstack/vue-query'
import { queryClient } from './config/queryClient'

import globalKeyPlugin, { addKeyCombo } from './plugins/globalKeyPlugin'
import { useDarkModeStore } from './stores/darkModeStore'
import { useThemeTokensStore } from './stores/themeTokensStore'

// Not waited for: the app shows now and follows sign-in when it's known; pages that need it
// wait for it themselves (router).
whenSignInKnown()

const app = createApp(App)
// What a component's code didn't catch (its handlers, hooks, watchers, render) says so, as a failed
// read or write does; the console says where it came from (in a built app, as a link to Vue's list
// of where errors happen).
app.config.errorHandler = (error, _instance, info) => {
	console.warn(`Unhandled error during ${info}`)
	notifyError(error)
}
// So does a promise of ours that failed with nothing waiting on it (a listener on the map, a
// timer): one whose error was made in this site's own files, as error trackers tell theirs apart.
// notifyError logs it, in place of the browser. One from another site's script (Google Maps', a
// browser extension's) is left to the browser.
window.addEventListener('unhandledrejection', (event) => {
	const { reason } = event
	if (!(reason instanceof Error && reason.stack?.includes(location.origin))) return
	event.preventDefault()
	notifyError(reason)
})
// Code a page needs that couldn't load, as after a deploy, says so with a Refresh button: Vite's
// documented fix (client/README.md, "New versions").
window.addEventListener('vite:preloadError', (event) => notifyNotLoaded(event.payload))
// The one list the editor and the pages build their blocks from.
app.provide(pageComponentsKey, joinPageComponents())
app.use(globalKeyPlugin)
app.use(createPinia())
app.use(VueQueryPlugin, { queryClient })
// Each page keeps where it was scrolled (router/pagePlace.ts). Before the router, as the plugin
// needs.
app.use(ScrollRestoration, { router, ...pagePlace })
app.use(router)

// Fire-and-forget — palette computed refs update reactively when tokens arrive.
// /styles/sf-system CSS is served from edge cache so the stylesheet itself is instant.
useThemeTokensStore().hydrate().catch(console.error)

// Secret pink mode, from anywhere in the app.
const darkMode = useDarkModeStore()
addKeyCombo('Ctrl+Shift+K', darkMode.togglePinkMode)

app.mount('#app')
