// `pnpm themes:schema`: writes themes/theme.schema.json, the published JSON Schema made from the
// theme file schema (src/domain/themeFile.ts), from the built API. test/themeSchema.test.mjs
// checks it's current. It's ignored by the formatter, so it stays as written here.
import fs from 'node:fs'
import path from 'node:path'
import { themeFileJsonSchema } from '../dist/domain/themeFile.js'

const out = path.resolve(import.meta.dirname, '../themes/theme.schema.json')
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, `${JSON.stringify(themeFileJsonSchema(), null, '\t')}\n`)
