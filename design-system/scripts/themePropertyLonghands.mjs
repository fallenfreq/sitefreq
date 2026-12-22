// `pnpm properties:longhands`: writes the longhands' file (themePropertyLonghands.ts), as
// test/themePropertyLonghands.mjs makes it; the design system's tests check it's current.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { LONGHANDS_FILE, makeFile } from '../test/themePropertyLonghands.mjs'

const made = await makeFile()
if (!existsSync(LONGHANDS_FILE) || readFileSync(LONGHANDS_FILE, 'utf8') !== made) {
	writeFileSync(LONGHANDS_FILE, made)
	console.log('design-system/themePropertyLonghands.ts: written')
}
