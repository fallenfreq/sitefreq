#!/usr/bin/env node
// `land [target] [-- words for its step]`: lands this branch's committed work on a target, by turns
// (land/README.md). The target is `main` unless named.
import { land } from './land.ts'
import { TurnFailed } from './run.ts'

const args = process.argv.slice(2)
const split = args.indexOf('--')
const before = split === -1 ? args : args.slice(0, split)
const words = split === -1 ? [] : args.slice(split + 1)
if (before.length > 1 || before.some((arg) => arg.startsWith('-'))) {
	console.error('Usage: land [target] [-- words for its step]')
	process.exit(1)
}
const say = (line: string) => console.log(`land: ${line}`)
try {
	process.exitCode = await land({ cwd: process.cwd(), target: before[0] ?? 'main', words, say })
} catch (error) {
	if (!(error instanceof TurnFailed)) throw error
	console.error(`land: ${error.message}`)
	process.exitCode = 1
}
