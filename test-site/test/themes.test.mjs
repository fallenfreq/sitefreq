// From test-site/: pnpm test. The site's own themes build on the platform's seed with no warnings,
// as the seed's own must: a release that would change how one draws says so here, not on a site.
import { buildSeedWith } from '@sitefreq/api/themeFileBuild'
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const THEMES = new URL('../themes/', import.meta.url)

test("the site's own themes build on the platform's with no warnings", async () => {
	const files = globSync('*.json', { cwd: THEMES })
	assert.ok(files.length > 0)
	const built = await buildSeedWith(
		files.map((file) => JSON.parse(readFileSync(new URL(file, THEMES), 'utf8'))),
	)
	assert.deepEqual(built.warnings, { list: [], more: 0 })
})
