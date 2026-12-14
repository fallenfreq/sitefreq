// From the root: node --test 'test/*.test.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
	loadSiteReference,
	makeSiteReference,
	SITE_REFERENCE_PAGE,
	siteReferenceProblems,
} from './siteReference.mjs'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const reference = await loadSiteReference(ROOT)

test('everything a site can import is documented', () => {
	assert.deepEqual(siteReferenceProblems(reference), [])
})

test('the site reference is as the code makes it', async () => {
	const text = readFileSync(ROOT + SITE_REFERENCE_PAGE, 'utf8')
	assert.ok(
		(await makeSiteReference(ROOT, text, reference)) === text,
		`${SITE_REFERENCE_PAGE} isn't as client/src/index.ts makes it: run pnpm docs:lists`,
	)
})
