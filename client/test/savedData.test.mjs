// From client/: pnpm test.
import { getSchema, resolveExtensions } from '@tiptap/core'
import { joinBackward, joinForward, setBlockType } from '@tiptap/pm/commands'
import { history, undo } from '@tiptap/pm/history'
import { EditorState, TextSelection } from '@tiptap/pm/state'
import { Transform } from '@tiptap/pm/transform'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getContentExtensions } from '../src/config/editor/contentExtensions.ts'
import { joinPageComponents } from '../src/config/editor/pageComponents.ts'
import { dataWarnings } from '../src/editor/savedData/dataWarnings.ts'
import { keepPieces, withDataAsText } from '../src/editor/savedData/pieces.ts'
import { withSavedData } from '../src/editor/savedData/savedData.ts'

// Saved data in a page being written (T-316): one piece in the editor, text in the page.

const extensions = withSavedData(
	getContentExtensions({ components: joinPageComponents() }),
	() => ({}),
)
const schema = getSchema(extensions)
const text = (words, ...marks) =>
	schema.text(
		words,
		marks.map((mark) => (typeof mark === 'string' ? schema.mark(mark) : mark)),
	)
const line = (...content) => schema.node('paragraph', null, content)
const doc = (...blocks) => schema.node('doc', null, blocks)
const link = (href) => schema.mark('link', { href })
const piece = (path, ...marks) => schema.node('savedData', { path }, null, marks)

/** An editor's state on a page, which has taken it as the editor does. */
function open(page) {
	const state = EditorState.create({ schema, plugins: [history(), keepPieces()] })
	return state.apply(
		state.tr
			.replaceWith(0, state.doc.content.size, page.content)
			.setMeta('addToHistory', false),
	)
}
const asText = (page) => withDataAsText(new Transform(page)).doc

test('text becomes a piece, its marks kept, and is saved as it was written', () => {
	const written = doc(
		line(text('Ring '), text('us on {{company.phone}}', 'bold'), text(' now')),
		line(text('{{company.phone}}', link('tel:{{company.phone}}')), text(' {{a}}{{b.c}}')),
	)
	const { doc: opened } = open(written)
	assert.deepEqual(
		opened.toJSON(),
		doc(
			line(
				text('Ring '),
				text('us on ', 'bold'),
				piece('company.phone', schema.mark('bold')),
				text(' now'),
			),
			line(
				piece('company.phone', link('tel:{{company.phone}}')),
				text(' '),
				piece('a'),
				piece('b.c'),
			),
		).toJSON(),
	)
	assert.deepEqual(asText(opened).toJSON(), written.toJSON())
})

test('code shows what is written, and a piece made code is text again', () => {
	const code = doc(
		line(text('{{a}}', 'code')),
		schema.node('codeBlock', null, [text('{{company.phone}}')]),
	)
	assert.ok(open(code).doc.eq(code))
	const state = open(doc(line(text('See {{a}} here'))))
	const inCode = state.apply(state.tr.addMark(1, state.doc.content.size - 1, schema.mark('code')))
	assert.ok(inCode.doc.eq(doc(line(text('See {{a}} here', 'code')))))
	const back = inCode.apply(inCode.tr.removeMark(1, inCode.doc.content.size - 1))
	assert.ok(back.doc.eq(state.doc))
})

test('typed, it becomes a piece with the cursor after it, and Undo takes the typing back', () => {
	let state = open(doc(line(text('Ring'))))
	state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, 5)))
	for (const key of ' {{a.b}}!') state = state.apply(state.tr.insertText(key))
	assert.ok(state.doc.eq(doc(line(text('Ring '), piece('a.b'), text('!')))))
	assert.equal(state.selection.from, 8)
	undo(state, (tr) => (state = state.apply(tr)))
	assert.ok(state.doc.eq(doc(line(text('Ring')))))
})

test('a place on the page is carried to the text and back', () => {
	const { doc: page } = open(doc(line(text('{{a}} and {{b}} end'))))
	const { mapping, doc: written } = withDataAsText(new Transform(page))
	const at = page.content.size - 3
	assert.equal(written.textBetween(mapping.map(at), written.content.size), 'nd')
	assert.equal(mapping.invert().map(mapping.map(at)), at)
})

test("it's taken before Link makes an address of what is pasted", () => {
	const names = resolveExtensions(extensions).map(({ name }) => name)
	assert.ok(names.indexOf('savedData') < names.indexOf('link'), names.join())
})

test('a value the data has not got is a problem where it is, and so is one written with spaces', () => {
	const { doc: page } = open(
		doc(
			line(text('Ring {{company.phone}} or {{company.fone}}')),
			line(text('mail', link('mailto:{{company}}')), text(' {{ company.phone }}')),
			line(text('ring', link('tel:{{ company.phone }}'))),
			line(text('{{ nothing }}', 'code')),
		),
	)
	const warnings = dataWarnings(page, { company: { phone: '1' } })
	assert.deepEqual(
		warnings.map(({ message, blocks }) => [message, page.nodeAt(blocks[0]).type.name]),
		[
			[
				"The site's data has no text or number at company.fone, so nothing shows here.",
				'savedData',
			],
			[
				"The site's data has no text or number at company, which a link's address here has, so it isn't a link.",
				'paragraph',
			],
			['Saved data is written with no spaces inside: {{company.phone}}.', 'paragraph'],
			['Saved data is written with no spaces inside: {{company.phone}}.', 'paragraph'],
		],
	)
})

// ProseMirror drops what a code block can't hold as text goes into one.
test('a line taken into a code block keeps what was written, whichever way it goes in', () => {
	const phone = text('Ring {{company.phone}} now', link('/a'))
	const page = doc(schema.node('codeBlock', null, [text('let a')]), line(phone))
	const joined = doc(schema.node('codeBlock', null, [text('let aRing {{company.phone}} now')]))
	const after = (state, at, command) => {
		let next = state.apply(state.tr.setSelection(TextSelection.create(state.doc, at)))
		assert.ok(command(next, (tr) => (next = next.apply(tr))))
		return next
	}
	const opened = open(page)
	const backspace = after(opened, 8, joinBackward)
	assert.deepEqual(backspace.doc.toJSON(), joined.toJSON())
	assert.deepEqual(after(opened, 6, joinForward).doc.toJSON(), joined.toJSON())
	let undone = backspace
	undo(undone, (tr) => (undone = undone.apply(tr)))
	assert.ok(undone.doc.eq(opened.doc))

	const { doc: made } = after(open(doc(line(phone))), 2, setBlockType(schema.nodes.codeBlock))
	assert.deepEqual(
		made.toJSON(),
		doc(schema.node('codeBlock', null, [text('Ring {{company.phone}} now')])).toJSON(),
	)
})
