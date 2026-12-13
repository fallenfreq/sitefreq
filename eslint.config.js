import sitefreq from '@sitefreq/eslint-config'
import { isPublicDoc } from '@sitefreq/shared/docs'
import { defineConfig, globalIgnores } from 'eslint/config'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import glossaryLinks from './lint/glossaryLinks.mjs'
import { pages } from './test/themeDocs.mjs'

// The docs whose glossary words are linked (docs/README.md, "The glossary"): every page the site
// shows to everyone, from its front matter, and the editor's. The maintainers' other pages join
// as the clear-words pass reaches them.
const GLOSSARY_LINKED = [
	...pages(import.meta.dirname).filter((path) =>
		isPublicDoc(readFileSync(join(import.meta.dirname, path), 'utf8')),
	),
	'docs/editor.md',
]

// The code rules every package and site share come from @sitefreq/eslint-config; these are this
// repo's own checks, of its docs and its own folders.
export default defineConfig([
	...sitefreq,
	globalIgnores(
		[
			'**/_demos',
			'./api/{client_dist,functions}',
			// Generated locally, ignored by git: the built component preview.
			'**/preview/out',
		],
		'Repo ignores',
	),
	...(GLOSSARY_LINKED.length
		? [
				{
					files: GLOSSARY_LINKED,
					plugins: { docs: { rules: { 'glossary-links': glossaryLinks } } },
					rules: { 'docs/glossary-links': 'error' },
				},
			]
		: []),
	{
		// The API's code doesn't hold to the strict type rules yet (T-169): these are the ones it
		// breaks.
		files: ['api/**/*.{js,mjs,cjs,ts,mts,cts}'],
		rules: {
			'@typescript-eslint/consistent-type-assertions': 'off',
			'@typescript-eslint/method-signature-style': 'off',
			'@typescript-eslint/no-explicit-any': 'off',
			'@typescript-eslint/no-non-null-assertion': 'off',
		},
	},
])
