import { blockAt, findNodeDOM, type DragHandleOptions } from '#/editor/extensions/dragHandle'
import type { Point } from '#/safePolygon/pointInPolygon'
import { safePolygon, type SafePolygonHandler } from '#/safePolygon/safePolygon'
import { useDragHandleStore } from '#/stores/dragHandleStore'
import { getExtensionOptions } from '#/utils/editor/editorUtils'
import type { Editor } from '@tiptap/vue-3'
import { onMounted, onUnmounted, watch } from 'vue'

// Which block the drag handle is for, as the pointer moves: the block under it, but while the
// pointer heads from a block for its handle (just above its top-left corner, over a hovered block
// or in the toolbar's slot alike), the handle stays and blocks crossed on the way don't take it
// (Floating UI's safe polygon, safePolygon/). Only once the handle is at its block: while it goes
// from another, there's nothing yet to head for.
export function useHandleHover(editor: Editor): void {
	const store = useDragHandleStore()
	// While the pointer heads for the handle; made anew each time it leaves the block.
	let heading: SafePolygonHandler | null = null
	// The last point over the handle's block, where a heading starts from.
	let lastInside: Point | null = null
	let latest: Point | null = null
	// The handle shown, not one on its way out.
	const shown = () =>
		document.querySelector<HTMLElement>('.floating-drag-handle-wrapper:not(.sf-is-leaving)')

	const stopHeading = () => {
		heading?.cancel()
		heading = null
		lastInside = null
	}

	// What the handle is for with the pointer over `target` at `point`: the block under it, or none
	// (the selected block's, in the toolbar's slot); 'keep' over the breadcrumbs, where moving
	// changes nothing, and over a handle on its way out.
	const forPoint = ([x, y]: Point, target: Element | null): number | null | 'keep' => {
		if (!target) return null
		if (target.closest('.node-path')) return 'keep'
		if (target.closest('.floating-drag-handle-wrapper') && !shown()?.contains(target))
			return 'keep'
		const view = editor.view
		if (!view.dom.contains(target)) return null
		const options = getExtensionOptions<DragHandleOptions>(editor, 'dragHandle')
		return options ? (blockAt(view, { left: x, top: y }, options)?.pos ?? null) : null
	}

	const show = (pos: number | null | 'keep') => {
		if (pos !== 'keep') store.setHoverNodePos(pos)
	}

	// Once a heading ends, from its last move or a rest: what's under the pointer now.
	const showUnderNow = () => {
		heading = null
		lastInside = null
		if (latest) show(forPoint(latest, document.elementFromPoint(...latest)))
	}

	const onPointerMove = (event: PointerEvent) => {
		// A finger has no hover; a drag moves nothing here.
		if (event.pointerType === 'touch' || store.isDragging) return
		const view = editor.view
		if (view.composing || !view.hasFocus()) {
			stopHeading()
			return
		}
		const point: Point = [event.clientX, event.clientY]
		latest = point
		const target = event.target instanceof Element ? event.target : null
		const under = forPoint(point, target)
		if (under === 'keep') {
			stopHeading()
			return
		}
		const pos = store.currentTargetPos
		const block = pos === null ? null : findNodeDOM(view, pos)
		if (block && target && block.contains(target)) {
			stopHeading()
			lastInside = point
			show(under)
			return
		}
		const move = { clientX: point[0], clientY: point[1], target }
		if (heading) {
			heading(move)
			return
		}
		const handle = shown()
		if (lastInside && block && handle) {
			// From the last point inside the block, where Floating UI starts from the first outside:
			// its menus are left beside the menu they open, our handle sits at a wide block's left
			// end, and from the first point outside it went on the first move from about 150 px away.
			heading = safePolygon()({
				x: lastInside[0],
				y: lastInside[1],
				side: 'top',
				source: block,
				target: handle,
				onClose: showUnderNow,
			})
			heading(move)
			return
		}
		if (target?.closest('.floating-drag-handle-wrapper')) return
		show(under)
	}

	// A new block for the handle, or a drag, starts afresh.
	watch(() => [store.currentTargetPos, store.isDragging], stopHeading)

	onMounted(() => document.addEventListener('pointermove', onPointerMove))
	onUnmounted(() => {
		document.removeEventListener('pointermove', onPointerMove)
		stopHeading()
	})
}
