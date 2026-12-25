// The address of the site's stylesheet: every page links it, the server sends it from there, and
// an admin's page loads it again once it has stored a new one.
export const STYLESHEET_PATH = '/styles/sf-system'

// Where the stylesheet says which themes are on: this property of the root, holding their classes in
// order. The build writes it, and a page reads it as soon as it's drawn (pageThemesStore.ts).
export const THEMES_ON_PROPERTY = '--sitefreq-themes-on'
