/** A file's size as a person reads it: "310 kB", "4.2 MB". */
export function sizeInWords(bytes: number, language?: string): string {
	const units = ['kilobyte', 'megabyte', 'gigabyte']
	let size = bytes > 0 ? Math.max(bytes / 1000, 1) : 0
	let at = 0
	while (size >= 999.5 && at < units.length - 1) {
		size /= 1000
		at++
	}
	return new Intl.NumberFormat(language, {
		style: 'unit',
		unit: units[at] ?? 'gigabyte',
		maximumFractionDigits: at === 0 || size >= 100 ? 0 : 1,
	}).format(size)
}
