// Somefreq's start: the platform with Somefreq's settings, then Somefreq's own extras.
import { createSiteApp } from './createSiteApp'
import { addKeyCombo } from './plugins/globalKeyPlugin'
import { useDarkModeStore } from './stores/darkModeStore'

const app = createSiteApp({ title: 'somefreq' })

// Secret pink mode, from anywhere in the app.
const darkMode = useDarkModeStore()
addKeyCombo('Ctrl+Shift+K', darkMode.togglePinkMode)

app.mount('#app')
