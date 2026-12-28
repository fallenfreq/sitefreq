// Lower case words joined by hyphens: a theme's class, and its parts' names. Its own module so a
// site's server can check a class without the theme file's checks and the CSS engine they bring.
export const CLASS_AND_PART_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
