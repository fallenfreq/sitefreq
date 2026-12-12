// The tickets (tickets/README.md): each file's fields and body, read from its front matter, and
// what's wrong with them. `pnpm tickets` lists them; the tests and `pnpm tickets` refuse a broken
// one. The front matter is the few YAML forms the README allows, read here by hand.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const FOLDER = 'tickets/'
export const FIELDS = [
	'id',
	'name',
	'epic',
	'type',
	'state',
	'priority',
	'created',
	'completed',
	'related',
]
export const TYPES = ['feature', 'bug', 'chore', 'idea']
export const STATES = ['unstarted', 'started', 'done']
// Highest first, as `pnpm tickets` sorts them.
export const PRIORITIES = ['highest', 'high', 'medium', 'low']

const FILE = /^(T-\d{3})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/
const ID = /^T-\d{3}$/
/** A ticket's ID wherever a text names it: not inside a file name (`T-127-loud-save-again.md`). */
export const TICKET_ID = /(?<![\w-])T-\d{3}(?![\w-])/g
/** A ticket cited in flat text (line breaks as spaces): its ID, then its name if quoted, as a
 * doc's section is cited (docs/README.md, "Citing a doc"). */
export const TICKET_CITATION = /(?<![\w-])(T-\d{3})(?![\w-])((?:,? "[^"]{1,100}")*)/g

/** The ticket files, each with its text; the folder's README is none. */
export const ticketFiles = (root) =>
	readdirSync(join(root, FOLDER))
		.filter((file) => file !== 'README.md')
		.sort()
		.map((file) => ({ file, text: readFileSync(join(root, FOLDER, file), 'utf8') }))

const isDate = (text) =>
	/^\d{4}-\d\d-\d\d$/.test(text)
	&& new Date(text + 'T00:00:00Z').toISOString().slice(0, 10) === text

// A YAML value as one line holds it: quoted with '' (a ' doubled inside) or "" (a JSON-style
// string), or plain unless YAML would read a plain one otherwise.
function scalar(text) {
	if (/^'(?:[^']|'')*'$/.test(text)) return { value: text.slice(1, -1).replaceAll("''", "'") }
	if (/^"(?:[^"\\]|\\.)*"$/.test(text)) {
		try {
			return { value: JSON.parse(text) }
		} catch {
			return { problem: `${text} isn't a string YAML reads` }
		}
	}
	if (/^[-?:,[\]{}#&*!|>'"%@`]/.test(text) || /: | #|:$/.test(text))
		return { problem: `${text} needs quotes in YAML` }
	return { value: text }
}

// One ticket's fields and body, or what's wrong with its front matter.
function readTicket({ file, text }) {
	const problems = []
	const named = FILE.exec(file)
	if (!named) problems.push("not a ticket's file name, T-<three digits>-<short-name>.md")
	const block = /^---\n([\s\S]*?)\n---\n/.exec(text)
	if (!block) return { problems: [...problems, 'no front matter between --- lines'] }
	const fields = {}
	for (const line of block[1].split('\n')) {
		const field = /^(\w+):(?: (.*))?$/.exec(line)
		if (!field?.[1] || !FIELDS.includes(field[1])) {
			problems.push(`front matter line "${line}"`)
			continue
		}
		if (field[1] in fields) problems.push(`${field[1]}: given twice`)
		const raw = field[2]?.trim() ?? ''
		if (field[1] === 'related') {
			const list = /^\[(.*)\]$/.exec(raw)
			if (list?.[1] === undefined) problems.push('related: a list, as [T-001, T-002] or []')
			fields.related = list?.[1].trim() ? list[1].split(',').map((id) => id.trim()) : []
			continue
		}
		const { value, problem } = raw ? scalar(raw) : { value: '' }
		if (problem) problems.push(`${field[1]}: ${problem}`)
		fields[field[1]] = value ?? raw
	}
	for (const name of FIELDS) if (!(name in fields)) problems.push(`${name}: missing`)
	const { id = '', name = '', epic = '', type, state, priority = '' } = fields
	const { created = '', completed = '', related = [] } = fields
	if (!ID.test(id)) problems.push(`id: "${id}" isn't T- and three digits`)
	else if (named && named[1] !== id)
		problems.push(`id: ${id}, where the file name says ${named[1]}`)
	if (!name) problems.push('name: empty')
	if (name.endsWith('.')) problems.push('name: ends with a full stop')
	if (!epic) problems.push('epic: empty')
	if (!TYPES.includes(type)) problems.push(`type: "${type ?? ''}" is none of ${TYPES.join(', ')}`)
	if (!STATES.includes(state))
		problems.push(`state: "${state ?? ''}" is none of ${STATES.join(', ')}`)
	if (priority && !PRIORITIES.includes(priority))
		problems.push(`priority: "${priority}" is blank or one of ${PRIORITIES.join(', ')}`)
	if (!isDate(created)) problems.push(`created: "${created}" isn't a date (YYYY-MM-DD)`)
	if (state === 'done' && !isDate(completed))
		problems.push(`completed: "${completed}" isn't a date, and the ticket is done`)
	if (state !== 'done' && completed) problems.push('completed: set, and the ticket is not done')
	if (isDate(created) && isDate(completed) && completed < created)
		problems.push(`completed: ${completed} is before created, ${created}`)
	const body = text.slice(block[0].length)
	if (!body.trim()) problems.push('no text after the front matter')
	return {
		ticket: { file, id, name, epic, type, state, priority, created, completed, related, body },
		problems,
	}
}

/** The tickets read from their files, and every problem, each with its file: a field missing or
 * not allowed, an ID twice, or a ticket named in `related` or the text that isn't there. A ticket
 * the text names is in `related` too. */
export function readTickets(files) {
	const read = files.map((file) => ({ file: file.file, ...readTicket(file) }))
	const tickets = read.flatMap(({ ticket }) => (ticket ? [ticket] : []))
	const ids = new Set(tickets.map(({ id }) => id))
	const problems = read.flatMap(({ file, problems }) =>
		problems.map((problem) => `${FOLDER}${file}: ${problem}`),
	)
	const seen = new Set()
	for (const { file, id, related, body } of tickets) {
		const problem = (text) => problems.push(`${FOLDER}${file}: ${text}`)
		if (seen.has(id)) problem(`id: ${id} is another ticket's too`)
		seen.add(id)
		for (const other of related)
			if (other === id) problem(`related: ${other} is this ticket`)
			else if (!ids.has(other)) problem(`related: ${other} isn't a ticket`)
		if (new Set(related).size !== related.length) problem('related: an ID twice')
		for (const [other] of body.matchAll(TICKET_ID))
			if (!ids.has(other)) problem(`the text names ${other}, which isn't a ticket`)
			else if (other !== id && !related.includes(other))
				problem(`the text names ${other}, which isn't in related`)
	}
	return { tickets, problems }
}

/** The tickets in the checkout at `root`, and what's wrong with them. */
export const loadTickets = (root) => readTickets(ticketFiles(root))
