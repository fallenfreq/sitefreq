import { onBeforeUnmount, shallowRef } from 'vue'

// How long a play holds the look off once its motion has ended, so it can be seen.
const HOLD_MS = 1000

/**
 * Plays columns of samples: a column's look comes off, and once the motion that starts has ended
 * and a moment has passed, goes back on, so a theme's transitions both ways can be seen. It ends
 * where it started, so nothing jumps. `settled` waits until nothing moves. `played` is told once a
 * play has ended, not one pressed again meanwhile, which starts over.
 */
export function useColumnPlays(
	settled: () => Promise<void>,
	played: (key: string) => void,
): { isOff: (key: string) => boolean; play: (key: string) => void } {
	const off = shallowRef(new Set<string>())
	// Each column's latest play, so one pressed again, or left on unmount, stops at its next step.
	const turns = new Map<string, number>()
	let stopped = false

	const setOff = (key: string, isOff: boolean) => {
		const next = new Set(off.value)
		if (isOff) next.add(key)
		else next.delete(key)
		off.value = next
	}

	async function run(key: string): Promise<void> {
		const turn = (turns.get(key) ?? 0) + 1
		turns.set(key, turn)
		const current = () => !stopped && turns.get(key) === turn
		setOff(key, true)
		await settled()
		await new Promise((done) => setTimeout(done, HOLD_MS))
		if (!current()) return
		setOff(key, false)
		await settled()
		if (current()) played(key)
	}

	onBeforeUnmount(() => {
		stopped = true
	})

	return { isOff: (key) => off.value.has(key), play: (key) => void run(key) }
}
