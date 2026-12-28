#!/usr/bin/env node
// `land-pre-push`, for a repo's pre-push hook: refuses a push to any of land.config.json's targets
// unless it's the lane's own, so `land` is the only way onto them. git gives the hook one line a
// ref: `<local ref> <local sha> <remote ref> <remote sha>`. `git push --no-verify` skips it.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { readConfig } from './config.ts'
import { LANE_PUSH, TurnFailed } from './run.ts'

function targetsOf(root: string): Set<string> {
	try {
		return new Set(Object.keys(readConfig(root).targets).map((name) => `refs/heads/${name}`))
	} catch (error) {
		if (!(error instanceof TurnFailed)) throw error
		console.error(`land-pre-push: ${error.message}`)
		process.exit(1)
	}
}

if (process.env[LANE_PUSH] !== '1') {
	const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
	const targets = targetsOf(root)
	const refused = readFileSync(0, 'utf8')
		.split('\n')
		.map((line) => line.split(' ')[2])
		.filter((ref): ref is string => ref !== undefined && targets.has(ref))
	if (refused.length) {
		const names = refused.map((ref) => ref.replace('refs/heads/', '')).join(', ')
		console.error(
			`${names} takes changes only through its lane: \`pnpm land\` (land's README).`,
		)
		process.exit(1)
	}
}
