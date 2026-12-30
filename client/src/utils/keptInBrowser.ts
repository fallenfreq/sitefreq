// What the browser remembers between visits, as text by its name. One set to block site data throws on
// any use of its storage: nothing is then remembered, and nothing fails.

/** What's kept under a name, or null. */
export function keptInBrowser(name: string): string | null {
	try {
		return localStorage.getItem(name)
	} catch {
		return null
	}
}

export function keepInBrowser(name: string, value: string): void {
	try {
		localStorage.setItem(name, value)
	} catch {
		// Not kept.
	}
}
