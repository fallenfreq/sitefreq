// Before Claude writes or edits a skill's text in this checkout (`<skill>/SKILL.md` or a file in
// its references/): refused until the writing-skills skill has been used in this conversation, by
// Claude or typed as /writing-skills. Claude Code may write the conversation's file a moment late,
// so a write in the same step as the skill's use can be refused once; Claude retries.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'

const SKILL = 'writing-skills'

// The checkout the file is in, so a skill outside one (in ~/.claude/skills/) isn't held to ours.
function checkoutOf(file) {
	for (let folder = dirname(file); folder !== dirname(folder); folder = dirname(folder))
		if (existsSync(join(folder, '.git'))) return folder
}

// Whether a line of the conversation's file records the skill's use: Claude's call of it, or the
// person's message that typed it.
function usesSkill(line) {
	let entry
	try {
		entry = JSON.parse(line)
	} catch {
		return false
	}
	const content = entry?.message?.content
	if (entry?.type === 'user' && typeof content === 'string')
		return content.includes(`<command-name>/${SKILL}</command-name>`)
	return (
		Array.isArray(content)
		&& content.some(
			(part) =>
				part?.type === 'tool_use' && part.name === 'Skill' && part.input?.skill === SKILL,
		)
	)
}

const input = JSON.parse(readFileSync(0, 'utf8'))
const filePath = input.tool_input?.file_path ?? ''
const root = filePath && checkoutOf(filePath)
const path = root ? relative(root, filePath).split(sep).join('/') : ''
if (/^\.claude\/skills\/[^/]+\/(?:SKILL\.md|references\/.+)$/.test(path)) {
	// With no conversation file to read, nothing is refused.
	const used =
		!input.transcript_path
		|| !existsSync(input.transcript_path)
		|| readFileSync(input.transcript_path, 'utf8').split('\n').some(usesSkill)
	if (!used)
		process.stdout.write(
			JSON.stringify({
				hookSpecificOutput: {
					hookEventName: 'PreToolUse',
					permissionDecision: 'deny',
					permissionDecisionReason: `Use the ${SKILL} skill first, then try again.`,
				},
			}),
		)
}
