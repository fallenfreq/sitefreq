import { DOCUMENT } from './slLayout.js'

// How a document's text runs, in the editor and on published pages alike, as TipTap's stylesheet
// sets it (the editors don't inject TipTap's own): spaces kept as typed and a long word broken to
// fit, no ligatures. TipTap's `font-feature-settings: "liga" 0` was for old Edge, which
// `font-variant-ligatures` now covers; its wrapped code isn't taken, as code keeps its lines and
// scrolls (reset.ts). A default, so it sits in the lowest layer.
export const DOCUMENT_TEXT = `@layer reset {
	${DOCUMENT} { position: relative; white-space: break-spaces; overflow-wrap: break-word; font-variant-ligatures: none; }
}
`
