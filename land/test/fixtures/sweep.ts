// Does what a waiting land does to the tickets folder, as fast as it can for `ms`: removes each
// file it can't read as JSON.
import { readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const [folder = '', ms = '0'] = process.argv.slice(2)
const tickets = join(folder, 'tickets')
const end = Date.now() + Number(ms)
while (Date.now() < end)
	for (const name of readdirSync(tickets)) {
		const file = join(tickets, name)
		try {
			JSON.parse(readFileSync(file, 'utf8'))
		} catch {
			rmSync(file, { force: true })
		}
	}
