// Bump this whenever seed.ts data changes in a way that requires a DB reseed.
// generateCss.ts warns when the seed's Root theme's version !== SEED_VERSION; nothing reseeds
// on its own. After bumping, run `pnpm seed:local`, and `pnpm seed:live` after the change
// is deployed (live builds the stylesheet with its own code).
// Must be valid semver (MAJOR.MINOR.PATCH).
export const SEED_VERSION = '2.128.0'

// The seed's Root theme, which carries SEED_VERSION. By its id, not its place in the enabled
// list: another theme may be the main one.
export const SEED_ROOT_ID = '01000000-0000-7000-8000-000000000000'
