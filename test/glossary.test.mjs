// From the root: node --test 'test/*.test.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { GLOSSARY_PAGE, glossaryProblems, loadGlossary, makeGlossary } from './glossary.mjs'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const glossary = await loadGlossary(ROOT)

test("the glossary's data holds together", () => {
	assert.deepEqual(glossaryProblems(glossary), [])
})

test('the glossary page is as its data makes it', () => {
	const text = readFileSync(ROOT + GLOSSARY_PAGE, 'utf8')
	assert.ok(
		makeGlossary(text, glossary) === text,
		`${GLOSSARY_PAGE} isn't as design-system/glossary.ts makes it: run pnpm docs:lists`,
	)
})

// remark-validate-links: every link between the docs lands on a page, and on a heading where it
// names one. Its output is the failure's message.
test('every link between the docs lands', () => {
	try {
		execFileSync(
			'pnpm',
			[
				'exec',
				'remark',
				'--quiet',
				'--frail',
				'--no-color',
				'--no-config',
				'--use',
				'remark-validate-links',
				'docs',
			],
			{ cwd: ROOT, encoding: 'utf8', stdio: 'pipe' },
		)
	} catch (error) {
		assert.fail(`${error.stdout}${error.stderr}`)
	}
})
