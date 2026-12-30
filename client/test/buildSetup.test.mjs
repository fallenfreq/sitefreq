// From client/: pnpm test. The build setup (build/sitefreq.ts) as a site's Vite resolves it.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { createServer, resolveConfig } from 'vite'
import { sitefreq } from '../build/sitefreq.ts'

const made = []
after(() => made.forEach((folder) => rmSync(folder, { recursive: true })))
const siteWith = (wranglerConfig) => {
	const folder = mkdtempSync(join(tmpdir(), 'site-'))
	made.push(folder)
	writeFileSync(join(folder, 'wrangler.toml'), wranglerConfig)
	return folder
}

const resolved = (root, command) =>
	resolveConfig({ root, configFile: false, plugins: sitefreq() }, command)

test("a site's dev server passes its server's addresses to the site's own Worker", async (t) => {
	// A stand-in Worker, which answers with the address it was asked for and the Host it was given.
	const worker = createHttpServer((asked, answer) =>
		answer.end(`${asked.url} for ${asked.headers.host}`),
	)
	await once(worker.listen(0, 'localhost'), 'listening')
	t.after(() => worker.close())
	const vite = await createServer({
		root: siteWith(`[dev]\nport = ${worker.address().port}`),
		configFile: false,
		plugins: sitefreq(),
		server: { port: 0, ws: false },
	})
	t.after(() => vite.close())
	await vite.listen()
	const { port } = vite.httpServer.address()
	const answered = async (path) => (await fetch(`http://localhost:${port}${path}`)).text()

	assert.match(await answered('/styles/sf-system'), /^\/styles\/sf-system for /)
	// These keep the Host the browser used: the server checks origins and builds addresses from it.
	for (const path of [
		'/trpc/session',
		'/auth/login',
		'/maintainer-docs/themes',
		'/problem-reports',
	])
		assert.equal(await answered(path), `${path} for localhost:${port}`)
	// Only the words themselves: an app's address that starts with one's letters is the app's.
	assert.doesNotMatch(await answered('/stylesheets'), / for /)
})

test("a site that sets no port is on Wrangler's own", async () => {
	const { server } = await resolved(siteWith('name = "a-site"'), 'serve')
	assert.equal(server.proxy['^/styles(?:[/?]|$)'].target, 'http://localhost:8787')
})

test("a fault in a site's Wrangler config stops its dev server, not its build", async () => {
	const site = siteWith('[dev]\nport = "8790"')
	await assert.rejects(resolved(site, 'serve'), /dev\.port/)
	await resolved(site, 'build')
})
