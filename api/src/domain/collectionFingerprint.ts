// What a collection's drawing was drawn from (T-279, rule 5): its route's reads, which hold many
// pages, as one fingerprint: their outputs' SHA-256, in RFC 8785's one form of JSON, so the same
// outputs give the same fingerprint wherever they were read. The drawing realm takes it from what
// it fetched, the server from the same reads through its own caller. Plain code, so both run it
// (`@sitefreq/api/collectionFingerprint`).
import canonicalize from 'canonicalize'
import type { PublicPageReadOutputs } from '../routes/publicPageReads.js'
import { hexDigest } from './digest.js'

/** A collection's route's reads, by their names in `publicPageReads`. */
export type CollectionReads = Pick<PublicPageReadOutputs, 'collection' | 'collectionPages'>

/** The fingerprint, in hex, of a collection's route's reads. Dates count as their JSON (ISO) form. */
export function collectionFingerprint(reads: CollectionReads): Promise<string> {
	const text = canonicalize({
		collection: reads.collection,
		collectionPages: reads.collectionPages,
	})
	if (text === undefined) throw new Error("A collection's reads are always JSON")
	return hexDigest('SHA-256', text)
}
