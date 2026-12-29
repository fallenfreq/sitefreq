// What a menu's data is: links, and groups of them one level deep, as the nav draws. Each message
// follows the place it's about ("Item 2 has no title": entries.ts).
import { z } from 'zod'

// The Data page checks by these too, where the page's policy refuses code made from text, which zod
// otherwise tries as a schema is made (api/src/server/pageDocument/policy.ts).
z.config({ jitless: true })

// A page on this site (`/about`), or an address of a kind that's safe as a link: never
// `javascript:`. Read as a browser reads it, which takes `/\example.com` for another site's.
const SITE = 'https://site.invalid'
const OTHER_KINDS = ['https:', 'http:', 'mailto:', 'tel:']
const parsed = (address: string, base?: string) => {
	try {
		return new URL(address, base)
	} catch {
		return null
	}
}
function isLinkAddress(address: string): boolean {
	if (address.startsWith('/')) return parsed(address, SITE)?.origin === SITE
	const url = parsed(address)
	return url !== null && OTHER_KINDS.includes(url.protocol)
}

const linkFields = {
	title: z.string({ error: 'has no title' }).trim().min(1, 'has no title'),
	/** A Material Symbols name, shown beside it in a dropdown or the narrow menu. */
	icon: z
		.string({ error: "has an icon that isn't a name in quotes" })
		.regex(/^[a-z0-9_]+$/, `has an icon that isn't a Material Symbols name, such as "info"`)
		.exactOptional(),
}
const address = z
	.string({ error: 'has no address (to)' })
	.refine(
		isLinkAddress,
		`has an address (to) that isn't a page of this site, such as "/about", or a whole address, such as "https://example.com"`,
	)

// Only for what isn't an object: a name it doesn't take is worded in entries.ts.
const notAnItem = {
	error: ({ code }: { code?: string }) =>
		code === 'invalid_type' ? "isn't an item: it starts with { and ends with }" : undefined,
}
const link = z.strictObject({ ...linkFields, to: address }, notAnItem)
// One object with a rule, not a choice of two: a choice's refusal doesn't say which key is wrong.
const item = z
	.strictObject(
		{
			...linkFields,
			to: address.exactOptional(),
			children: z
				.array(link, { error: "has children that aren't a list" })
				.min(1, 'has an empty list of children')
				.exactOptional(),
		},
		notAnItem,
	)
	.refine(({ to, children }) => (to === undefined) !== (children === undefined), {
		error: ({ input }) =>
			typeof input === 'object' && input !== null && 'to' in input
				? 'has both an address (to) and children: a group only opens its links'
				: 'has no address (to) and no children',
	})

export const menu = z.array(item, { error: "isn't a list: it starts with [ and ends with ]" })
/** A menu's links and groups, in order. */
export type Menu = z.infer<typeof menu>
