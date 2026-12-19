// From api/: pnpm test, which builds dist/ first: the server is read from it.
import assert from 'node:assert/strict'
import { test } from 'node:test'

// The stamp is kept once read, so each test loads its own copy of the module.
let copies = 0
const freshServerStamp = async () =>
	(await import(`../dist/server/stamp.js?copy=${++copies}`)).serverStamp

// The site's files, as Cloudflare's binding gives them: what's asked for is counted.
function files(answers) {
	const asked = []
	return {
		asked,
		fetch: async (address) => {
			asked.push(new URL(address).pathname)
			const answer = answers.shift()
			return answer ?? new Response('Not Found', { status: 404 })
		},
	}
}

test("reads the build's stamp from its file, once", async () => {
	const serverStamp = await freshServerStamp()
	const assets = files([new Response('1734567890123\n')])
	assert.equal(await serverStamp(assets), '1734567890123')
	assert.equal(await serverStamp(assets), '1734567890123')
	assert.deepEqual(assets.asked, ['/sitefreq-stamp.txt'])
})

test('a missing file is an error, not "no stamp", and is asked again', async () => {
	const serverStamp = await freshServerStamp()
	const assets = files([undefined, new Response('42')])
	await assert.rejects(
		serverStamp(assets),
		/stamp \(\/sitefreq-stamp\.txt\) can't be read \(404\)/,
	)
	assert.equal(await serverStamp(assets), '42')
})

test('an empty file is an error', async () => {
	const serverStamp = await freshServerStamp()
	await assert.rejects(serverStamp(files([new Response('')])), /can't be read \(200\)/)
})
