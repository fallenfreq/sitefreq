export const THEMES = ['light', 'dark', 'pink'] as const
export type Theme = (typeof THEMES)[number]

/** The class of the theme the site's dark mode shows. */
export const DARK_THEME_CLASS = 'theme-dark'
