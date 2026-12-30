import { computed, ref, watch, type Ref } from 'vue'

/**
 * The classes a popover wears as it comes and goes, for its `:class`: `sf-is-entering` as it opens,
 * taken off once it has been drawn, and `sf-is-leaving` as it starts closing, whoever closes it (a
 * click outside or Escape too). The theme draws both, and keeps a closing popover showing while it
 * goes; nothing waits here (context-and-states.md, "Coming and going").
 *
 * They're state for the template rather than classes set on the element, as Vue writes the whole
 * class attribute again whenever the component updates.
 */
export function usePopoverComingAndGoing(box: Ref<HTMLElement | null>) {
	const entering = ref(false)
	const leaving = ref(false)
	let frame = 0
	// Counts the turns from open to closed and back, so one ended doesn't end the next.
	let turn = 0

	const onBeforeToggle = (event: ToggleEvent) => {
		cancelAnimationFrame(frame)
		turn++
		const opening = event.newState === 'open'
		entering.value = opening
		leaving.value = !opening
	}
	// Drawn once with the class, then without it, so the theme's transition runs: two frames, as
	// Vue's own transitions wait, as the first can come before the popover's first drawing. Gone, it
	// stops wearing `sf-is-leaving` once what the theme drew has ended, as Vue's transitions do.
	const onToggle = (event: ToggleEvent) => {
		const el = box.value
		if (event.newState !== 'open') {
			const ended = turn
			if (el)
				void Promise.allSettled(el.getAnimations().map(({ finished }) => finished)).then(
					() => {
						if (turn === ended) leaving.value = false
					},
				)
			return
		}
		frame = requestAnimationFrame(() => {
			frame = requestAnimationFrame(() => {
				entering.value = false
			})
		})
	}

	watch(
		box,
		(el, _old, onCleanup) => {
			if (!el) return
			el.addEventListener('beforetoggle', onBeforeToggle)
			el.addEventListener('toggle', onToggle)
			onCleanup(() => {
				cancelAnimationFrame(frame)
				el.removeEventListener('beforetoggle', onBeforeToggle)
				el.removeEventListener('toggle', onToggle)
			})
		},
		// Before the component's own mounted hook, which may open it at once.
		{ immediate: true, flush: 'sync' },
	)

	return computed(() => ({ 'sf-is-entering': entering.value, 'sf-is-leaving': leaving.value }))
}
