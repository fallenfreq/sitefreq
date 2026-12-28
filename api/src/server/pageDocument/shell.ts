// The site's page (its built index.html), which every page document the server answers is made from.
// Read once per server instance, as the files can't change while it runs (stamp.ts), with a plain GET
// that carries none of the visitor's headers.

let shell: Promise<string> | undefined

/** The site's built page. A page that can't be read is an error, and is read again next time. */
export function readShell(assets: Fetcher): Promise<string> {
	shell ??= (async () => {
		// The files ignore the address's host.
		const answer = await assets.fetch('https://assets.local/')
		if (!answer.ok)
			throw new Error(
				`The site's page (/) can't be read (${answer.status}): was the site built?`,
			)
		return answer.text()
	})()
	shell.catch(() => void (shell = undefined))
	return shell
}
