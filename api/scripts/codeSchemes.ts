// `pnpm --filter @sitefreq/api code:schemes`: writes src/domain/css/codeSchemes.ts from
// highlight.js's base16 schemes, for the version installed. test/codeColours.test.mjs checks it's
// current.
import fs from 'node:fs'
import path from 'node:path'
import { codeSchemesFile } from './codeSchemesFile.ts'

fs.writeFileSync(
	path.resolve(import.meta.dirname, '../src/domain/css/codeSchemes.ts'),
	codeSchemesFile(),
)
