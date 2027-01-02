// Pictures added from a person's own device, kept by the site and answered at /uploads/<id>
// (T-302): what the client, the server and the pages that use them agree on.
import { SERVER_WORDS } from './appRoutes.ts'

/** The first part of every uploaded picture's address, which the platform's server answers. */
export const UPLOADS_PATH = `/${SERVER_WORDS.uploads}`

/** An uploaded picture's address, which the pages using it hold: it never changes. */
export const uploadAddress = (pictureId: string) => `${UPLOADS_PATH}/${pictureId}`

const ID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const wholeId = new RegExp(`^${ID}$`)
const inText = new RegExp(`${UPLOADS_PATH}/(${ID})`, 'g')
const wholeAddress = new RegExp(`^${UPLOADS_PATH}/${ID}$`)

export const isPictureId = (text: string) => wholeId.test(text)

/** Whether a text is an uploaded picture's address and nothing else. */
export const isUploadAddress = (text: string) => wholeAddress.test(text)

/** The uploaded pictures a text names by their addresses (a page's content as it's stored), each once. */
export const uploadsIn = (text: string): string[] => [
	...new Set(Array.from(text.matchAll(inText), ([, id = '']) => id)),
]

/** The kinds of picture that can be uploaded. */
export const PICTURE_TYPES = [
	'image/webp',
	'image/jpeg',
	'image/png',
	'image/gif',
	// It can hold a script, which its address lets nothing run (the api's server/upload.ts).
	'image/svg+xml',
] as const
export type PictureType = (typeof PICTURE_TYPES)[number]

/**
 * The most bytes one may have: reading it takes the server's time, which the free plan caps at 10 ms a
 * request. Measured on live (T-310): 2.5 MB took 7 ms and 4.9 MB 12 ms, so 3 MB stays under it.
 */
export const MAX_PICTURE_BYTES = 3_000_000

/** The most a picture may be, as it's said to people. */
export const MAX_PICTURE_SIZE_IN_WORDS = `${MAX_PICTURE_BYTES / 1_000_000} MB`
