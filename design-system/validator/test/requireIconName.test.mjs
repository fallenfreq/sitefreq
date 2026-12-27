// From validator/: pnpm test.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { requireIconName } from '../rules/requireIconName.ts'
import { checkHtml } from './checkHtml.mjs'

// As the page draws them (docs/design-system/essentials/page-format.md, "Icons").
const icon = '<span class="sf-icon" aria-hidden="true">home</span>'
const named = '<span class="sf-icon" role="img" aria-label="Home">home</span>'
const nothingIn = (what) =>
	`A screen reader has nothing to read in this ${what}: give its icon a name, such as aria-label="Home"`

test('an icon with no name, alone in what a screen reader announces, is a result', () => {
	const page = `<p>Back to <a href="/">${icon}</a></p>
<button class="sf-icon">${icon}</button>
<h2><strong>${icon}</strong></h2>
<ul><li><p>${icon}</p></li></ul>
<table><tr><td><p>${icon}<br></p><p></p></td></tr></table>
<ul><li><a href="/" aria-label=" "><strong>${icon}</strong></a></li></ul>
<h3>${icon}<img src="a.png" alt=""></h3>`
	assert.deepEqual(
		checkHtml(requireIconName, page),
		['link', 'button', 'heading', 'list item', 'table cell', 'link', 'heading'].map(
			(what, i) => ({ message: nothingIn(what), lines: [i + 1] }),
		),
	)
})

test('several icons in one are one result, and what is nearest them is what is empty', () => {
	const page = `<table><tr><td>
${icon}
${icon}
</td></tr></table>
<ul><li>Words <a href="/">${icon}</a></li></ul>`
	assert.deepEqual(checkHtml(requireIconName, page), [
		{
			message:
				'A screen reader has nothing to read in this table cell: give one of its icons a name, such as aria-label="Home"',
			lines: [2, 3],
		},
		{ message: nothingIn('link'), lines: [5] },
	])
})

test('a name, words or a picture beside it, or nothing that needs a name, is no result', () => {
	const page = `<a href="/">${named}</a>
<a href="/">${icon} Home</a>
<a href="/" aria-label="Home">${icon}</a>
<a href="/" title="Home">${icon}</a>
<a href="/"><span class="sf-icon">★</span></a>
<h2 class="sf-icon">Words</h2>
<h2>${icon}<img src="a.png" alt="Home"></h2>
<ul><li>${icon}<ul><li>Home</li></ul></li></ul>
<ul><li>${icon}${named}</li></ul>
<table><tr><td>${icon}<my-chart></my-chart></td></tr></table>
<p>${icon}</p>
<p>Press ${icon} to go home</p>
<ul><li></li></ul>`
	assert.deepEqual(checkHtml(requireIconName, page), [])
})
