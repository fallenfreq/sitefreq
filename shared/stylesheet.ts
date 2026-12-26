// The address of the site's stylesheet: every page links it, the server sends it from there, and
// an admin's page loads it again once it has stored a new one.
export const STYLESHEET_PATH = '/styles/sf-system'

// Where the stylesheet says which themes are on: this property of the root, holding their classes in
// order. The build writes it, and a page reads it as soon as it's drawn (pageThemesStore.ts).
export const THEMES_ON_PROPERTY = '--sitefreq-themes-on'

// Where it says which of them pages are drawn in, by their classes: the light one, always, and the
// dark one, on a site that has one.
export const LIGHT_THEME_PROPERTY = '--sitefreq-light-theme'
export const DARK_THEME_PROPERTY = '--sitefreq-dark-theme'
