// `pnpm docs:lists`: makes each class, token, rule, name and part list on the design system's pages,
// our root theme's values, the breakpoints' widths, the Reference's indexes from those lists, and the
// glossary's entries and the site reference, again from their data (design-system/vocabulary.ts,
// design-system/tokens.ts, design-system/validator/rules/, design-system/layouts.ts,
// design-system/elements.ts, api/themes/root.json, api/src/domain/rootThemeTokens.ts,
// api/src/domain/collapseThresholdDefaults.ts, design-system/glossary.ts, client/src/index.ts),
// which test/themeDocs.mjs, test/glossary.mjs and test/siteReference.mjs say how.
import { readFileSync, writeFileSync } from 'node:fs'
import { GLOSSARY_PAGE, glossaryProblems, loadGlossary, makeGlossary } from '../test/glossary.mjs'
import {
	loadSiteReference,
	makeSiteReference,
	SITE_REFERENCE_PAGE,
	siteReferenceProblems,
} from '../test/siteReference.mjs'
import {
	listPlaces,
	loadSpec,
	makeIndexes,
	makeLists,
	markdownFiles,
	notInData,
	pages,
} from '../test/themeDocs.mjs'

const ROOT = new URL('../', import.meta.url).pathname
const spec = await loadSpec(ROOT)
let failed = false
const write = (page, text, made) => {
	if (made === text) return
	writeFileSync(ROOT + page, made)
	console.log(`${page}: written`)
}
const texts = new Map()
for (const page of pages(ROOT)) {
	const text = readFileSync(ROOT + page, 'utf8')
	const { made, unknown } = makeLists(text, spec)
	if (unknown.length) {
		for (const entry of unknown) console.error(`${page}: ${notInData(entry)}`)
		failed = true
	} else write(page, text, made)
	texts.set(page, unknown.length ? text : made)
}
const places = listPlaces(texts)
const cited = markdownFiles(ROOT)
for (const [page, text] of texts) {
	const { made, missing } = makeIndexes(text, spec, places, cited)
	if (missing.length) {
		for (const { kind, name } of missing)
			console.error(`${page}: ${name} is on no ${kind} list`)
		failed = true
	} else write(page, text, made)
}
const glossary = await loadGlossary(ROOT)
const problems = glossaryProblems(glossary)
if (problems.length) {
	for (const problem of problems) console.error(`design-system/glossary.ts: ${problem}`)
	failed = true
} else {
	const text = readFileSync(ROOT + GLOSSARY_PAGE, 'utf8')
	write(GLOSSARY_PAGE, text, makeGlossary(text, glossary))
}
const reference = await loadSiteReference(ROOT)
const undocumented = siteReferenceProblems(reference)
if (undocumented.length) {
	for (const problem of undocumented) console.error(`site reference: ${problem}`)
	failed = true
} else {
	const text = readFileSync(ROOT + SITE_REFERENCE_PAGE, 'utf8')
	write(SITE_REFERENCE_PAGE, text, await makeSiteReference(ROOT, text, reference))
}
if (failed) process.exit(1)
