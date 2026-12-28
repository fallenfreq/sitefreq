// What the page and the shrinking worker say to each other.

/** A picture ready to send. */
export interface ShrunkPicture {
	file: Blob
	width: number
	height: number
}

/** Why a file can't be used: it isn't a picture this browser opens, or it's too large to send. */
export type Refusal = 'unreadable' | 'too-large'

export type ShrinkAnswer = { picture: ShrunkPicture } | { refused: Refusal } | { failed: string }
