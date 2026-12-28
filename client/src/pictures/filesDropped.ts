/** The pictures in what's dropped or pasted, or none when it's something else that also holds one: a
 * table's or a document's copy carries a picture of itself. */
export function filesIn(data: DataTransfer | null): File[] {
	const files = [...(data?.files ?? [])]
	if (!data || files.length === 0) return []
	const html = new DOMParser().parseFromString(data.getData('text/html'), 'text/html').body
	const isMore = html.textContent.trim() !== '' || html.querySelector('table') !== null
	return isMore ? [] : files
}

/** Stops a file let go on the window from opening in place of the page, which the browser does unless
 * something took it. Given `onDropped`, those are its files. Returns what ends it. */
export function takeFilesDropped(onDropped?: (files: File[]) => void): () => void {
	const heard = (event: DragEvent) => {
		if (!event.dataTransfer?.types.includes('Files') || event.defaultPrevented) return
		event.preventDefault()
		if (event.type === 'drop') onDropped?.(filesIn(event.dataTransfer))
	}
	window.addEventListener('dragover', heard)
	window.addEventListener('drop', heard)
	return () => {
		window.removeEventListener('dragover', heard)
		window.removeEventListener('drop', heard)
	}
}
