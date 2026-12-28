// The platform's version, which every platform package states too (as Vue's and Angular's packages
// share one), and the last version that changed what themes can use: a name of any kind removed, an
// update of css-tree or mdn-data taking something away from a property themes can use, or a
// property's place made stricter. That one rising is a breaking release of the platform and of the
// spec (nextRelease, releaseRecord.ts). The release command (`pnpm sitefreq:release`) sets the two
// below, never by hand.
export const PLATFORM_VERSION = '0.1.0'
export const LAST_CHANGE_FOR_THEMES = '0.1.0'
