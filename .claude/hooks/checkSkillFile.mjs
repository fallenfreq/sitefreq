// After Claude edits a file: if it's a skill's `<skill>/SKILL.md`, the writing-skills checks run
// now, while writing. Claude Code gives the edit as JSON on stdin; exit 2 hands the message on
// stderr back to Claude.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'

const SKILLS = '.claude/skills/'

// The checkout the file is in, found from the file, so an edit in a worktree is checked too.
function checkoutOf(file) {
	for (let folder = dirname(file); folder !== dirname(folder); folder = dirname(folder))
		if (existsSync(join(folder, '.git'))) return folder
}

const input = JSON.parse(readFileSync(0, 'utf8'))
const filePath = input.tool_input?.file_path
const root = filePath && checkoutOf(filePath)
const path = root ? relative(root, filePath).split(sep).join('/') : ''
const folder = /^\.claude\/skills\/([^/]+)\/SKILL\.md$/.exec(path)?.[1]
if (folder) {
	// A hook that throws is silent, so checks that can't load (no packages installed yet) are a
	// problem it reports.
	const problems = await import('../../test/skillFiles.mjs').then(
		({ checkSkill, skillNames }) =>
			checkSkill(folder, readFileSync(filePath, 'utf8'), skillNames(root)),
		(error) => [error.message],
	)
	if (problems.length) {
		const file = `${SKILLS}${folder}/SKILL.md`
		process.stderr.write(
			`${file}:\n${problems.join('\n')}\nThe rules are the writing-skills skill's.\n`,
		)
		process.exit(2)
	}
}
