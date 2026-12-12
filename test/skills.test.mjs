// From the root: node --test 'test/*.test.mjs'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { checkSkill, checkSkills } from './skillFiles.mjs'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const hook = (name) => join(ROOT, '.claude/hooks', name)
const run = (script, input) =>
	spawnSync(process.execPath, [script], { input: JSON.stringify(input), encoding: 'utf8' })

test('every skill keeps the writing-skills rules a script can check', () => {
	assert.deepEqual(checkSkills(ROOT), [])
})

const skill = (fields, body = 'Text.') => `---\n${fields.join('\n')}\n---\n\n${body}\n`
const good = ['name: writing-notes', 'description: Writes notes. Use when asked for notes.']
const names = ['writing-notes', 'reading-notes']

test('a skill that keeps the rules has no problems', () => {
	assert.deepEqual(
		checkSkill('writing-notes', skill(good, 'Then use the `reading-notes` skill.'), names),
		[],
	)
})

test('a skill is refused for what Claude Code would misread or never find', () => {
	const problems = (fields, body, folder = 'writing-notes') =>
		checkSkill(folder, skill(fields, body), names)
	assert.match(
		problems(['name: writing-notes', 'description: Writes notes: short ones.'])[0],
		/isn't YAML/,
	)
	assert.match(problems(good, 'Text.', 'reading-notes')[0], /where its folder is reading-notes/)
	assert.match(
		problems(['name: notes', 'description: Writes notes.'], 'Text.', 'notes').join(),
		/verb-ing/,
	)
	assert.match(problems(['name: writing-notes'])[0], /description: missing/)
	assert.match(
		problems(good, 'Use the `sending-notes` skill.')[0],
		/sending-notes skill, which isn't one/,
	)
	assert.match(
		problems(good, 'Run .claude/skills/reading-notes/scripts/notes.mjs.')[0],
		/links into the reading-notes/,
	)
	assert.match(
		problems(good, 'See [it](../reading-notes/notes.txt).')[0],
		/links into the reading-notes/,
	)
	assert.match(
		problems(good, 'The\n`sending-notes` skill.')[0],
		/sending-notes skill, which isn't one/,
	)
	assert.deepEqual(checkSkill('writing-notes', skill(good).replaceAll('\n', '\r\n'), names), [])
})

// A checkout in a temporary folder, with a skill's folder in it.
function checkout() {
	const root = mkdtempSync(join(tmpdir(), 'skills-test-'))
	mkdirSync(join(root, '.git'))
	const folder = join(root, '.claude/skills/writing-notes')
	mkdirSync(folder, { recursive: true })
	return { root, folder }
}

test('a skill file is refused until writing-skills has been used', () => {
	const { root, folder } = checkout()
	const transcript = (lines) => {
		const file = join(root, `t${Math.random()}.jsonl`)
		writeFileSync(file, lines.map((line) => JSON.stringify(line)).join('\n'))
		return file
	}
	const write = (file_path, transcript_path) =>
		run(hook('requireWritingSkills.mjs'), { tool_input: { file_path }, transcript_path }).stdout
	const skillFile = `${folder}/SKILL.md`
	const command = '<command-name>/writing-skills</command-name>'
	const said = { type: 'assistant', message: { content: [{ type: 'text', text: command }] } }
	const used = {
		type: 'assistant',
		message: {
			content: [{ type: 'tool_use', name: 'Skill', input: { skill: 'writing-skills' } }],
		},
	}
	const typed = { type: 'user', message: { content: command } }
	assert.match(write(skillFile, transcript([said])), /"permissionDecision":"deny"/)
	assert.equal(write(skillFile, transcript([said, used])), '')
	assert.equal(write(skillFile, transcript([typed])), '')
	assert.equal(write(`${folder}/assets/note.md`, transcript([said])), '')
	assert.equal(write(join(root, 'docs/notes.txt'), transcript([said])), '')
	assert.equal(write('/outside/.claude/skills/writing-notes/SKILL.md', transcript([said])), '')
})

test("a skill's edit that breaks a rule is handed back to Claude", () => {
	const { folder } = checkout()
	const file = `${folder}/SKILL.md`
	writeFileSync(file, skill(good))
	assert.equal(run(hook('checkSkillFile.mjs'), { tool_input: { file_path: file } }).status, 0)
	writeFileSync(file, skill(['name: writing-notes']))
	const broken = run(hook('checkSkillFile.mjs'), { tool_input: { file_path: file } })
	assert.equal(broken.status, 2)
	assert.match(broken.stderr, /description: missing/)
})
