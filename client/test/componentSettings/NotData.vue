<template><div /></template>

<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{
	onPick: () => void
	anything: any
	icon: string | Component
	place: [number, number]
	size: `${number}px`
	years: Record<number, string>
	picked?: () => void
	title: string
}>()
</script>
