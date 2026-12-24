// A text's digest in hex, as each stored hash is written. Plain code, so an admin's browser runs it
// too.
export async function hexDigest(algorithm: 'SHA-1' | 'SHA-256', text: string): Promise<string> {
	const digest = await crypto.subtle.digest(algorithm, new TextEncoder().encode(text))
	return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}
