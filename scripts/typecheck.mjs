// Type-checks the packages touched by staged files (pre-commit), or every package with --all
// (CI, after it builds). Builds themselves don't type-check. Prints only errors.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const PACKAGES = {
	api: { dir: 'api', cmd: ['tsc', '-p', 'tsconfig.check.json'] },
	'api scripts': { dir: 'api', cmd: ['tsc', '-p', 'scripts/tsconfig.json'] },
	client: { dir: 'client', cmd: ['vue-tsc', '--build'] },
	somefreq: { dir: 'somefreq', cmd: ['vue-tsc', '--build'] },
	'test site': { dir: 'test-site', cmd: ['vue-tsc', '--build'] },
	shared: { dir: 'shared', cmd: ['tsc', '-p', 'tsconfig.json'] },
	'design system': { dir: 'design-system', cmd: ['tsc', '-p', 'tsconfig.json'] },
}

function touched() {
	const files = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR'], {
		encoding: 'utf8',
	})
		.split('\n')
		.filter(
			(f) =>
				/\.(ts|mts|vue|js|mjs)$/.test(f) || /(^|\/)(tsconfig[^/]*|package)\.json$/.test(f),
		)
	const out = new Set()
	for (const f of files) {
		// The root's shared settings and its TypeScript decide every package's check.
		if (f === 'tsconfig.base.json' || f === 'package.json')
			for (const name of Object.keys(PACKAGES)) out.add(name)
		if (f.startsWith('api/')) out.add('api')
		if (f.startsWith('api/scripts/') || f === 'api/package.json') out.add('api scripts')
		if (f.startsWith('client/')) out.add('client')
		// A site's check reads the platform's client code, as its build does.
		if (f.startsWith('client/') || f.startsWith('somefreq/')) out.add('somefreq')
		if (f.startsWith('client/') || f.startsWith('test-site/')) out.add('test site')
		// The client's types come from api source (AppRouter, the schemas). The design system is
		// used by shared/, the api and the client; shared/ by the api and the client.
		if (f.startsWith('api/src/')) {
			out.add('client')
			out.add('somefreq')
			out.add('test site')
		}
		if (f.startsWith('design-system/')) out.add('design system')
		if (f.startsWith('design-system/') || f.startsWith('shared/')) {
			out.add('shared')
			out.add('api')
			out.add('api scripts')
			out.add('client')
			out.add('somefreq')
			out.add('test site')
		}
	}
	return out
}

const names = process.argv.includes('--all') ? Object.keys(PACKAGES) : [...touched()]
let failed = false
for (const name of names) {
	const { dir, cmd } = PACKAGES[name]
	const [bin, ...args] = cmd
	// Package-local binary if it has one, otherwise the workspace root's.
	const local = `${dir}/node_modules/.bin/${bin}`
	const exe = existsSync(local) ? `node_modules/.bin/${bin}` : `../node_modules/.bin/${bin}`
	const r = spawnSync(exe, args, { cwd: dir, stdio: 'inherit' })
	if (r.status !== 0) {
		console.error(`\ntypecheck: ${name} has type errors`)
		failed = true
	}
}
process.exit(failed ? 1 : 0)
