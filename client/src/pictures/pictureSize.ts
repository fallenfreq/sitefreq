/** A picture's own width and height, read from its address, or null if it doesn't load. */
export async function pictureSizeAt(
	address: string,
): Promise<{ width: number; height: number } | null> {
	const picture = new Image()
	picture.src = address
	const loaded = await Promise.race([
		picture.decode().then(
			() => true,
			() => false,
		),
		new Promise<false>((resolve) => setTimeout(() => resolve(false), 10_000)),
	])
	// An SVG can have no size of its own.
	if (!loaded || !picture.naturalWidth || !picture.naturalHeight) return null
	return { width: picture.naturalWidth, height: picture.naturalHeight }
}
