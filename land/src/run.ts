// Running git, gh and the repo's own commands. They run plainly, in the process group of whoever
// runs them: a turn's commands run in the turn's group (turn.ts), which land ends as a whole at the
// turn's time limit or when it's stopped (land.ts).
import { execFileSync, spawnSync } from 'node:child_process'

export class TurnFailed extends Error {}

// The variable the pre-push hook lets through.
export const LANE_PUSH = 'LAND_PUSH'

export interface Runner {
	git: (...args: string[]) => string
	tryGit: (...args: string[]) => { ok: boolean; output: string }
	// A push the pre-push hook lets through (prePush.ts).
	lanePush: (...args: string[]) => { ok: boolean; output: string }
	tryGh: (...args: string[]) => { ok: boolean; stdout: string; output: string }
	// A gh command whose output nobody reads (`gh run watch`): none of it is kept.
	ghQuietly: (...args: string[]) => void
	// The repo's own commands, with their output shown as they run.
	shell: (command: string, env?: Record<string, string>) => void
}

export function runner(cwd: string): Runner {
	const run = (file: string, args: string[], env: Record<string, string> = {}) => {
		const result = spawnSync(file, args, {
			cwd,
			encoding: 'utf8',
			env: { ...process.env, ...env },
		})
		if (result.error) throw result.error
		return {
			ok: result.status === 0,
			output: `${result.stdout}${result.stderr}`.trim(),
			stdout: result.stdout.trim(),
		}
	}
	return {
		git(...args) {
			const { ok, output, stdout } = run('git', args)
			if (!ok) throw new TurnFailed(`git ${args.join(' ')} failed:\n${output}`)
			return stdout
		},
		tryGit(...args) {
			const { ok, output } = run('git', args)
			return { ok, output }
		},
		lanePush(...args) {
			const { ok, output } = run('git', ['push', ...args], { [LANE_PUSH]: '1' })
			return { ok, output }
		},
		tryGh(...args) {
			const { ok, stdout, output } = run('gh', args)
			return { ok, stdout, output }
		},
		ghQuietly(...args) {
			spawnSync('gh', args, { cwd, stdio: 'ignore' })
		},
		shell(command, env = {}) {
			try {
				execFileSync('/bin/sh', ['-c', command], {
					cwd,
					stdio: 'inherit',
					env: { ...process.env, ...env },
				})
			} catch {
				throw new TurnFailed(`${command} failed`)
			}
		},
	}
}

// One word for a POSIX shell, so the step's words reach it as given.
export function shellWord(word: string): string {
	return /^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replaceAll("'", `'\\''`)}'`
}
