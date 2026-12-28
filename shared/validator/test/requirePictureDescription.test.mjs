// From shared/: pnpm test.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { requirePictureDescription } from '../rules/requirePictureDescription.ts'
import { checkHtml } from './checkHtml.mjs'

test('a picture with no description at all is a result; one, or an empty one, is not', () => {
	const page = `<img src="a.png" />
<img src="a.png" title="A loaf" />
<div><a href="/"><img src="a.png" /></a></div>
<img src="a.png" alt="A loaf on a table" />
<img src="a.png" alt="" />
<img src="a.png" alt />`
	assert.deepEqual(
		checkHtml(requirePictureDescription, page),
		[1, 2, 3].map((line) => ({
			message:
				'This picture has no description for people who can\'t see it: give it one (alt), or an empty one (alt="") if it\'s only decoration',
			lines: [line],
		})),
	)
})
