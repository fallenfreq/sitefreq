---
id: T-211
name: One home for loading Google Maps
epic: Small clean-ups
type: chore
state: unstarted
priority:
created: 2026-12-21
completed:
related: [T-172]
---

Somefreq's map works, but loading Google Maps has no single home. The map page makes the loader
and sets Google's refused-key callback (never removed), the map store keeps the "refused" flag,
and the search box, add marker and your-location parts call the global `google.maps.importLibrary`
with casts, working only because the map page loaded Google first.

Decided (2026-12-21), to do later: upgrade `@googlemaps/js-api-loader` to 2.x (its `setOptions`
and typed `importLibrary` replace the deprecated `Loader`), and give Somefreq one module,
`googleMaps.ts` beside `trpc.ts`: it sets the key once from the server, owns the refused-key
callback and the one "can't show the map" state, and passes on `importLibrary`. Every map part
imports from it; the casts and the store's flag go. Nothing changes for someone using the map.
