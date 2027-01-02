<template><div /></template>

<script setup lang="ts">
import type { Comment, Group, Json, Link } from './types'

withDefaults(
	defineProps<{
		team: { name: string; role: string; photo?: string }[]
		menu?: (Link | Group)[]
		// eslint-disable-next-line vue/no-required-prop-with-default -- a site may write one so
		columns: 2 | 3 | 4
		loud: boolean
		staff?: number
		words?: string | null
		/** @pattern ^https: */
		address?: string | null
		/** @minItems 3 */
		three?: string[]
		/** @minLength 5 */
		five?: string
		/** @exclusiveMinimum 0 */
		positive?: number
		hours?: Record<string, string>
		comments?: Comment[]
		json?: Json
		first?: Link
		second?: Link
		class?: string
	}>(),
	{ columns: 2 },
)
</script>

<style scoped>
/* Scoped, so the Vue plugins' development code writes its export over several lines (T-366). */
</style>
