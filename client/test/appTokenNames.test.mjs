// From client/: pnpm test. `--sf-` names are the design system's, so every one in the app's own code,
// its styles, templates, scripts and comments alike, is one the spec has and doesn't deprecate: a
// release that removes a token can't silently drop a colour or a space from the editor, and the
// platform moves off a name in the release that deprecates it (as api/test/releaseRecord.test.mjs
// checks of the stylesheet's fixed CSS). A plain search: what reads a name doesn't matter.
import { specStandingOf } from '@sitefreq/api/themeTokensCss'
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const SRC = new URL('../src/', import.meta.url)

// A whole name; the prefix alone (`'--sf-'.length`) isn't one, and one built in code
// (`--sf-alpha-${step}`) can't be checked here, so both are skipped.
const NAME = /--sfx?-[\w-]*\w(?![\w$-])/g

/** The names in a text the spec hasn't or deprecates, each with why. */
const refusedIn = (text, standingOf = specStandingOf) =>
	[...new Set(text.match(NAME))].flatMap((name) => {
		const standing = standingOf(name)
		return standing === 'current' ? [] : [`${name}: ${standing}`]
	})

test("the app's own code names no token or spec part the spec hasn't or deprecates", () => {
	const files = globSync('**/*.{vue,css,ts,html}', { cwd: SRC })
	assert.ok(files.some((file) => file.endsWith('.vue')))
	const refused = files.flatMap((file) =>
		refusedIn(readFileSync(new URL(file, SRC), 'utf8')).map((why) => `${file}: ${why}`),
	)
	assert.deepEqual(refused, [])
})

test("a name the spec hasn't or deprecates is refused, wherever it is; a prefix or one built in code is not", () => {
	const text = `<p style="color: rgb(var(--sf-gone-1))"></p> 'var(--sf-old-1)' /* --sf-primary */
		\`var(--sf-alpha-\${step})\` name.slice('--sf-'.length)`
	const standingOf = (name) =>
		name === '--sf-old-1' ? 'deprecated' : name === '--sf-primary' ? 'current' : 'unknown'
	assert.deepEqual(refusedIn(text, standingOf), [
		'--sf-gone-1: unknown',
		'--sf-old-1: deprecated',
	])
})
