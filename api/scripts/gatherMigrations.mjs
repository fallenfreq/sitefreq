#!/usr/bin/env node
// sitefreq-migrations, from a site's folder: gathers the platform's migrations and the site's into
// its gathered/ (migrations.mjs), refusing one that live D1 couldn't apply. Its migrate commands
// run it before wrangler applies them.
import { readFileSync } from 'node:fs'
import { gatherMigrations, semicolonsInComments } from './migrations.mjs'

const migrations = gatherMigrations(process.cwd())
const refused = migrations.flatMap(({ path, file }) =>
	semicolonsInComments(readFileSync(file, 'utf8')).map((comment) => `${path}: ${comment.trim()}`),
)
if (refused.length > 0) {
	console.error(
		'A comment in a migration has a ;, which live D1 can\'t apply (docs/database.md, "Migrations"):\n'
			+ refused.join('\n'),
	)
	process.exit(1)
}
console.log(`${migrations.length} migrations gathered.`)
