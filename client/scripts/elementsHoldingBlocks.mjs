// `pnpm elements:blocks`: writes the elements' list into the shared package
// (shared/elementsHoldingBlocks.ts), as test/elementsHoldingBlocks.mjs makes it; the client's tests
// check it's current. Run with the editor's code loaded (`--import ./test/editorModules.mjs`).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { LIST_FILE, makeList } from '../test/elementsHoldingBlocks.mjs'

const made = await makeList()
if (!existsSync(LIST_FILE) || readFileSync(LIST_FILE, 'utf8') !== made) {
	writeFileSync(LIST_FILE, made)
	console.log('shared/elementsHoldingBlocks.ts: written')
}
