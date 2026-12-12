// `pnpm tickets`: the open tickets (tickets/README.md), one a line: ID, epic, age in days,
// priority, state and name, read from their files, set priorities first, then by ID. `--all` adds the done
// ones; `--epic <name>` keeps one epic's. Every ticket is checked as `pnpm test` checks it
// (readTickets.mjs); a problem is printed after the list and fails the command.
import { parseArgs } from 'node:util'
import { loadTickets, PRIORITIES } from './readTickets.mjs'

const ROOT = new URL('../../../../', import.meta.url).pathname
const { values } = parseArgs({
	options: { all: { type: 'boolean', default: false }, epic: { type: 'string' } },
})
const { tickets, problems } = loadTickets(ROOT)

const epic = values.epic?.toLowerCase()
if (epic !== undefined && !tickets.some((ticket) => ticket.epic.toLowerCase() === epic)) {
	const epics = [...new Set(tickets.map((ticket) => ticket.epic))]
	console.error(`No epic is named "${values.epic}". The epics: ${epics.join(', ')}.`)
	process.exit(1)
}

const today = new Date().toISOString().slice(0, 10)
const days = (date) => Math.round((Date.parse(today) - Date.parse(date)) / 86_400_000)
// Set priorities first, highest first; then by ID.
const rank = ({ priority }) => (priority ? PRIORITIES.indexOf(priority) : PRIORITIES.length)
const rows = tickets
	.filter((ticket) => values.all || ticket.state !== 'done')
	.filter((ticket) => epic === undefined || ticket.epic.toLowerCase() === epic)
	.sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id))
	.map((ticket) => [
		ticket.id,
		ticket.epic,
		Number.isNaN(days(ticket.created)) ? '?' : `${days(ticket.created)}d`,
		ticket.priority,
		ticket.state,
		ticket.name,
	])

const widths = rows.reduce(
	(most, row) => most.map((width, column) => Math.max(width, row[column].length)),
	[0, 0, 0, 0, 0],
)
for (const row of rows)
	console.log(
		row
			.map((cell, column) =>
				column === 2 ? cell.padStart(widths[column]) : cell.padEnd(widths[column] ?? 0),
			)
			.join('  ')
			.trimEnd(),
	)
console.log(`${rows.length} ticket${rows.length === 1 ? '' : 's'}`)

if (problems.length) {
	console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'}:`)
	for (const problem of problems) console.error(problem)
	process.exit(1)
}
