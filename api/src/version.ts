// The platform's version, which every platform package states too (as Vue's and Angular's packages
// share one), and the last version that changed what themes can use: a name of any kind removed, or
// an update of css-tree or mdn-data taking something away from a property themes can use. That one
// rising is a major of the platform and of the spec. The release command (`pnpm release`) sets
// the two below, never by hand.
export const PLATFORM_VERSION = '1.0.0'
export const LAST_CHANGE_FOR_THEMES = '1.0.0'
