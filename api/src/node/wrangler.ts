// What the site commands (seed.ts, checkThemes.ts, stylesheet.ts) share: which database they work
// on, and running the site's wrangler on it.
import {
	spawnSync,
	type SpawnSyncOptionsWithBufferEncoding,
	type SpawnSyncReturns,
} from 'node:child_process'
import { z } from 'zod'
import type { MemoryD1 } from './d1Memory.js'

/** The site's local database, or its live one. */
export type Target = 'local' | 'live'

/** The target the command was given, or its usage and exit 1. */
export function commandTarget(command: string): Target {
	const target = process.argv[2]
	if (target === 'local' || target === 'live') return target
	console.error(`Usage: ${command} local|live, from the site's folder`)
	process.exit(1)
}

// The binding the platform's server reads (api/src/server/index.ts); wrangler takes it in place of
// the database's name.
export const DATABASE = 'DB'

/** Wrangler's flag for the target's database. */
export const targetFlag = (target: Target) => (target === 'local' ? '--local' : '--remote')

// Wrangler is the site's own, at the version it pins (a peer of this package), run by name from the
// site's folder: the site's scripts and `pnpm exec` put its installed tools on the path. Not npx,
// which may fetch another version, and refuses a site whose `devEngines` names another package
// manager. With `quiet`, the output is taken rather than shown, whole, however long: a table read
// whole grows with each release (Node's default stops a command at 1 MiB of output).
export function tryWrangler(
	args: string[],
	{ quiet = false, ...options }: { quiet?: boolean } & SpawnSyncOptionsWithBufferEncoding = {},
): SpawnSyncReturns<Buffer> {
	return spawnSync('wrangler', args, {
		cwd: process.cwd(),
		stdio: quiet ? 'pipe' : 'inherit',
		maxBuffer: Infinity,
		...options,
	})
}

/** What a failed wrangler run does: by default wranglerFailed's. */
export type OnWranglerFailure = (result: SpawnSyncReturns<Buffer>) => never

/** Shows why wrangler failed, from what was taken (its --json errors go to stdout), and exits. */
export function wranglerFailed(result: SpawnSyncReturns<Buffer>): never {
	for (const output of [result.stdout, result.stderr]) if (output) process.stderr.write(output)
	if (result.error) console.error(result.error.message)
	process.exit(result.status ?? 1)
}

/** Runs wrangler; if it fails, `failed` (by default, exits as it does). */
export function wrangler(
	args: string[],
	options: Parameters<typeof tryWrangler>[1] = {},
	failed: OnWranglerFailure = wranglerFailed,
): SpawnSyncReturns<Buffer> {
	const result = tryWrangler(args, options)
	if (result.status !== 0) failed(result)
	return result
}

/** Runs wrangler with `input` on its stdin, which it reads as the file /dev/stdin; exits as it
 * does if it fails. Node's pipe to a child is a socket, which Linux won't open as /dev/stdin
 * (ENXIO; macOS does), so `cat` copies it into a real pipe. */
export function wranglerReadingInput(args: string[], input: string): void {
	const result = spawnSync('sh', ['-c', 'cat | exec wrangler "$@"', 'sh', ...args], {
		cwd: process.cwd(),
		input,
		stdio: ['pipe', 'inherit', 'inherit'],
	})
	if (result.status !== 0) wranglerFailed(result)
}

// What `wrangler d1 execute --json` prints: one answer a statement; the rows of the first.
const wranglerAnswer = z.array(z.object({ results: z.array(z.record(z.string(), z.unknown())) }))

/** The rows one statement reads from the target's database. */
export const d1Rows = (target: Target, sql: string, failed?: OnWranglerFailure) =>
	wranglerAnswer.parse(
		JSON.parse(
			wrangler(
				['d1', 'execute', DATABASE, targetFlag(target), '--json', '--command', sql],
				{ quiet: true },
				failed,
			).stdout.toString(),
		),
	)[0]?.results ?? []

/**
 * Copies `tables` from the target's database into one in memory, in order, each read whole with a
 * plain SELECT and its rows put in as they are. (Not D1's export: it locks the database while it
 * runs, and needs write access.) A row the migrations put in too (the design record's, a name) is
 * replaced by the target's. Keys aren't checked: the rows held together where they came from, and
 * the tables a copy leaves out would leave keys pointing at nothing.
 */
export async function copyTables(
	target: Target,
	copy: MemoryD1,
	tables: string[],
	failed?: OnWranglerFailure,
): Promise<void> {
	await copy.exec('PRAGMA foreign_keys = OFF')
	for (const table of tables)
		for (const row of d1Rows(target, `SELECT * FROM ${table}`, failed)) {
			const columns = Object.keys(row)
			await copy
				.prepare(
					`INSERT OR REPLACE INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
				)
				.bind(...Object.values(row))
				.run()
		}
}
