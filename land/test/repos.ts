// Throwaway repos for the tests: a bare `origin` and clones of it, and the land command run in one
// as a session runs it, with test/fixtures/gh standing in for GitHub's checks.
import { execFileSync, spawn, type ChildProcessByStdio } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Readable } from 'node:stream'

const CLI = join(import.meta.dirname, '../src/cli.ts')
const FIXTURES = join(import.meta.dirname, 'fixtures')

export function git(cwd: string, ...args: string[]): string {
	return execFileSync('git', args, {
		cwd,
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'pipe'],
	}).trim()
}

export interface Repos {
	folder: string
	origin: string
	clone: (name: string) => string
	// A file committed on a clone's current branch.
	commit: (cwd: string, file: string, text: string, message?: string) => string
	originHas: (branch: string) => string | undefined
	done: () => void
}

// `config` is the repo's land.config.json; `files` more files for its first commit.
export function repos(config: unknown, files: Record<string, string> = {}): Repos {
	const folder = mkdtempSync(join(tmpdir(), 'land-test-'))
	const origin = join(folder, 'origin.git')
	execFileSync('git', ['init', '--quiet', '--bare', '--initial-branch=main', origin])
	const clone = (name: string) => {
		const cwd = join(folder, name)
		execFileSync('git', ['clone', '--quiet', origin, cwd], { stdio: 'ignore' })
		git(cwd, 'config', 'user.name', 'Test')
		git(cwd, 'config', 'user.email', 'test@example.com')
		git(cwd, 'config', 'commit.gpgsign', 'false')
		return cwd
	}
	const commit = (cwd: string, file: string, text: string, message = `change ${file}`) => {
		writeFileSync(join(cwd, file), text)
		git(cwd, 'add', file)
		git(cwd, 'commit', '--quiet', '-m', message)
		return git(cwd, 'rev-parse', 'HEAD')
	}
	const seed = clone('seed')
	git(seed, 'checkout', '--quiet', '-b', 'main')
	for (const [file, text] of Object.entries({
		...files,
		'land.config.json': JSON.stringify(config),
	}))
		writeFileSync(join(seed, file), text)
	git(seed, 'add', '.')
	git(seed, 'commit', '--quiet', '-m', 'first')
	git(seed, 'push', '--quiet', 'origin', 'main')
	return {
		folder,
		origin,
		clone,
		commit,
		originHas(branch) {
			try {
				return git(origin, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`)
			} catch {
				return undefined
			}
		},
		done: () => rmSync(folder, { recursive: true, force: true }),
	}
}

export interface Landing {
	code: number | null
	out: string
}

// Runs `land` in `cwd`; `gh` is the stand-in's mode. `onLine` hears each line as it's printed.
export function land(
	cwd: string,
	args: string[],
	gh = 'pass',
	onLine?: (line: string) => void,
): Promise<Landing> {
	return new Promise((done, failed) => {
		const child = landProcess(cwd, args, onLine, gh)
		let out = ''
		const hear = (chunk: Buffer) => (out += chunk.toString())
		child.stdout.on('data', hear)
		child.stderr.on('data', hear)
		child.on('error', failed)
		child.on('close', (code) => done({ code, out }))
	})
}

// The land process itself, for a test that stops it; `onLine` hears each line it prints.
export function landProcess(
	cwd: string,
	args: string[],
	onLine?: (line: string) => void,
	gh = 'pass',
): ChildProcessByStdio<null, Readable, Readable> {
	const child = spawn(process.execPath, [CLI, ...args], {
		cwd,
		stdio: ['ignore', 'pipe', 'pipe'],
		env: { ...process.env, PATH: `${FIXTURES}:${process.env['PATH']}`, FAKE_GH: gh },
	})
	const hear = (chunk: Buffer) => {
		for (const line of chunk.toString().split('\n')) if (line) onLine?.(line)
	}
	child.stdout.on('data', hear)
	child.stderr.on('data', hear)
	return child
}
