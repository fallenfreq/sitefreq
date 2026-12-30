// A slug names a page or a collection in its addresses (a collection's /c/<slug>, a page's
// /<slug>, whose slug may have several parts): letters and numbers in any alphabet, each with its
// accents and other marks, and hyphens. The api makes one from a name and checks each one it's
// sent; the client puts one typed in into a slug's case.

// What shows nothing: the selector that makes ❤ an emoji (❤️), joiners, a Hangul filler.
const invisible = /\p{Default_Ignorable_Code_Point}/gu
// Accents and other marks with no letter or number to sit on.
const loneMarks = /(?<![\p{L}\p{M}\p{N}])\p{M}+/gu
const between = /[^\p{L}\p{M}\p{N}]+/gu
const slug = /^(?!.*\p{Default_Ignorable_Code_Point})(?:[\p{L}\p{N}]\p{M}*|-)+$/u

// The characters a slug may hold, each mark on a letter or number and nothing invisible. Its
// case is slugCase's, which whatever takes a slug in applies first.
export function isSlug(text: string) {
	return slug.test(text)
}

// What's said when text isn't a slug, by the api when it refuses one.
export const notASlug = 'Slug may only contain letters, numbers, and hyphens'

/** A page's slug as the parts of its address (`about/team` is `about`, `team`): a page's slug may
 * have several, a collection's has one (T-308). */
export const slugParts = (slug: string): string[] => slug.split('/')

// A page's slug: one or more slugs with `/` between, so none empty and none at either end.
export function isPageSlug(text: string) {
	return slugParts(text).every(isSlug)
}

// What's said when text isn't a page's slug.
export const notAPageSlug =
	'Slug may only contain letters, numbers, and hyphens, with / between its parts'

// A slug's case, for one made from a name and one sent in alike, so an address in capitals finds
// its page: lowercased, without the dot İ leaves on its i (İstanbul makes istanbul), in Unicode's
// composed form (NFC) so a name typed either way makes the same slug. The marks are put in their
// standard order (NFD) first, so the dot is found wherever it sits among the i's marks, and the
// same text always comes out.
export function slugCase(text: string) {
	return text
		.toLowerCase()
		.normalize('NFD')
		.replace(/(?<=i\p{M}*)\u0307/gu, '')
		.normalize('NFC')
}

// A name as a slug: what shows nothing, and marks on nothing, dropped; whatever else isn't a
// letter or a number made one hyphen, none at either end; then slugCase. Its case comes after the
// hyphens, as an address's does, so both agree on a Greek final sigma. Empty when the name has no
// letter or number.
export function slugify(name: string) {
	return slugCase(
		name
			.normalize('NFC')
			.replace(invisible, '')
			.replace(loneMarks, '')
			.replace(between, '-')
			.replace(/^-|-$/g, ''),
	)
}
