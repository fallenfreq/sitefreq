// A skill's `<skill>/SKILL.md` against the writing-skills rules a script can check: its
// frontmatter as YAML reads it, its name, and the skills it names.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'

export const SKILLS = '.claude/skills/'
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
// "the `committing-changes` skill" or "The writing-tickets skill", wrapped or not: a skill named.
const NAMED_SKILL = /\b[Tt]he\s+`?([a-z0-9]+(?:-[a-z0-9]+)+)`?\s+skill\b/g
// A path into a skill's folder: `.claude/skills/<name>/…` or `../<name>/…`.
const SKILL_PATH = /(?:skills|\.\.)\/([a-z0-9-]+)\//g

/** The skills' folder names in the checkout at `root`. */
export const skillNames = (root) =>
	readdirSync(join(root, SKILLS), { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map((entry) => entry.name)

/** What's wrong with `<folder>/SKILL.md`, given its text and every skill's name. */
export function checkSkill(folder, text, names) {
	const block = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)
	if (!block) return ['no frontmatter between --- lines at the top']
	let fields
	try {
		fields = parse(block[1])
	} catch (error) {
		return [`the frontmatter isn't YAML Claude Code can read: ${error.message.split('\n')[0]}`]
	}
	if (typeof fields !== 'object' || fields === null || Array.isArray(fields))
		return ['the frontmatter is not a list of fields']
	const problems = []
	const { name, description, when_to_use: whenToUse } = fields
	if (name !== folder) problems.push(`name: "${name ?? ''}", where its folder is ${folder}`)
	if (!NAME.test(folder) || folder.length > 64)
		problems.push(`${folder}: lowercase letters, digits and hyphens, at most 64`)
	if (!folder.split('-')[0].endsWith('ing'))
		problems.push(`${folder}: starts with a verb-ing, as the other skills' names do`)
	for (const [field, value] of [
		['description', description],
		['when_to_use', whenToUse],
	]) {
		if (value === undefined && field === 'when_to_use') continue
		if (typeof value !== 'string' || !value.trim()) problems.push(`${field}: missing or empty`)
		else if (value.includes('\n')) problems.push(`${field}: more than one line`)
	}
	const body = text.slice(block[0].length)
	for (const [, other] of `${description ?? ''}\n${whenToUse ?? ''}\n${body}`.matchAll(
		NAMED_SKILL,
	))
		if (!names.includes(other)) problems.push(`names the ${other} skill, which isn't one`)
	for (const [, other] of body.matchAll(SKILL_PATH))
		if (other !== folder)
			problems.push(`links into the ${other} skill's folder: name the skill instead`)
	return problems
}

/** Every skill's problems in the checkout at `root`, each with its file. */
export function checkSkills(root) {
	const names = skillNames(root)
	return names.flatMap((folder) => {
		const file = `${SKILLS}${folder}/SKILL.md`
		let text
		try {
			text = readFileSync(join(root, file), 'utf8')
		} catch {
			return [`${file}: missing`]
		}
		return checkSkill(folder, text, names).map((problem) => `${file}: ${problem}`)
	})
}
