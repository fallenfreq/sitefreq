// Workers KV's operations that drawings take (DrawingStorage, src/config/envs.ts), kept in a Map, and
// a waitUntil whose work the checks wait for. `failing` makes a write fail, as one past the day's
// allowance does.
export function memoryKv() {
	const values = new Map()
	const later = []
	const kv = {
		values,
		failing: false,
		// What tells a KV namespace from other settings (src/config/envs.ts).
		getWithMetadata: async () => ({ value: null, metadata: null }),
		async get(key, { type }) {
			if (type !== 'stream') throw new Error('Only streams are asked for')
			return values.has(key) ? new Response(values.get(key)).body : null
		},
		async put(key, value) {
			if (kv.failing) throw new Error('KV put() limit exceeded for the day.')
			values.set(key, value)
		},
		async delete(key) {
			values.delete(key)
		},
		async list({ prefix }) {
			const keys = [...values.keys()]
				.filter((name) => name.startsWith(prefix))
				.map((name) => ({ name }))
			return { keys, list_complete: true }
		},
	}
	return {
		kv,
		waitUntil: (promise) => later.push(promise),
		/** Waits for the work kept going after the answers. */
		settled: async () => {
			while (later.length) await later.shift()
		},
	}
}
