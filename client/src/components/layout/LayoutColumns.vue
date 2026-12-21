<template>
	<div
		class="sl-columns"
		:class="{
			'sl-align-y-start': align === 'start',
			'sl-align-y-center': align === 'center',
			'sl-align-y-end': align === 'end',
		}"
		:style="{ '--sl-cols': `repeat(${columns}, 1fr)` }"
	>
		<slot />
	</div>
</template>

<script setup lang="ts">
import { type PropType } from 'vue'

defineProps({
	columns: { type: Number as PropType<2 | 3 | 4>, default: 2 },
	align: {
		type: String as PropType<'start' | 'center' | 'end' | 'stretch'>,
		default: 'stretch',
	},
})
</script>
