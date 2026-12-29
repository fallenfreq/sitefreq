// Where a drawing's pieces are kept in the site's drawing storage (T-306), each under its page's or
// collection's prefix, so deleting one deletes all it had. A part's key is new for each drawing and
// written once. A page's content is kept by its version: a version's content never changes (each
// save raises the version), so its copy is the same bytes whichever drawing wrote it.

export const pagePrefix = (pageId: number) => `page/${pageId}/`
export const collectionPrefix = (tagId: number) => `collection/${tagId}/`

/** A new part's key under this prefix. */
export const newPartKey = (prefix: string) => `${prefix}part/${crypto.randomUUID()}`

/** The key of the copy of a page's content at this version. */
export const contentKey = (pageId: number, version: number) =>
	`${pagePrefix(pageId)}content/${version}`

/** JSON text as it can stand in a script element: `<` escaped, so nothing in it can end the script.
 * Still the same JSON. */
export const scriptSafeJson = (json: string) => json.replaceAll('<', '\\u003c')
