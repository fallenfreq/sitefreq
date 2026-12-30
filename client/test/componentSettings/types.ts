export interface Link {
	/** @minLength 1 */
	title: string
	/**
	 * an address on this site, such as /about
	 * @pattern ^/
	 */
	to: string
	children?: never
}
export interface Group {
	title: string
	to?: never
	/** @minItems 1 */
	children: Link[]
}
export interface Comment {
	words: string
	/** @minItems 1 */
	replies?: Comment[]
}
/** Holds itself through a list and a choice, not only a group. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }
