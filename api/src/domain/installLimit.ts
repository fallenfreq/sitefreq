import type { ThemeRows } from './themeRows.js'

// How much an install sends to be stored: about four times Root's (558 KB), the largest there is. The
// install's check refuses by it, with its other reasons, and the server, against a broken or hostile
// request.
const MOST_BYTES = 2_000_000

/** Why these rows are too large to install; none when they aren't. */
export const tooLargeToInstall = (
	rows: Record<keyof ThemeRows, readonly unknown[]>,
): string | undefined =>
	new TextEncoder().encode(JSON.stringify(rows)).length > MOST_BYTES
		? `It's too large to install: a theme is at most ${MOST_BYTES / 1_000_000} MB as it's stored`
		: undefined
