import { STAMP_FILE } from '@sitefreq/shared/stamp'

// The stamp of the build this server was deployed with (T-201's "The stamp"), read from the file
// the build wrote among the site's files. Cloudflare serves a Worker the files of its own version,
// so it can't change while this server instance runs: it's read once.
//
// A file that can't be read is an error, never "no stamp", so whatever asked fails with a message
// rather than rebuilding the stylesheet over and over.

let known: string | undefined

export async function serverStamp(assets: Fetcher): Promise<string> {
	if (known !== undefined) return known
	// The files ignore the address's host.
	const response = await assets.fetch(`https://assets.local/${STAMP_FILE}`)
	const stamp = response.ok ? (await response.text()).trim() : ''
	if (!stamp)
		throw new Error(
			`The build's stamp (/${STAMP_FILE}) can't be read (${response.status}): was the site built?`,
		)
	known = stamp
	return stamp
}
