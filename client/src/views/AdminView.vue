<template>
	<SfPageShell title="Admin">
		<p class="sf-loudness-1">You have the "admin" role in this project.</p>
		<div class="sl-cluster sf-gap-sm">
			<RouterLink
				class="sf sf-button sf-loudness-3 sf-on-hover"
				:to="{ name: 'admin-pages' }"
			>
				Manage pages
			</RouterLink>
			<RouterLink
				class="sf sf-button sf-loudness-3 sf-on-hover"
				:to="{ name: 'admin-collections' }"
			>
				Manage tags
			</RouterLink>
			<RouterLink
				class="sf sf-button sf-loudness-3 sf-on-hover"
				:to="{ name: 'admin-themes' }"
			>
				Manage themes
			</RouterLink>
			<RouterLink
				class="sf sf-button sf-loudness-3 sf-on-hover"
				:to="{ name: 'admin-theme-states' }"
			>
				Theme states
			</RouterLink>
		</div>
	</SfPageShell>
</template>

<script setup lang="ts">
import SfPageShell from '#/components/ui/SfPageShell.vue'
</script>
