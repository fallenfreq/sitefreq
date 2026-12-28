<template>
	<SfPageShell v-if="page">
		<PageContent :page="page" />
	</SfPageShell>
	<div v-else-if="notFound" class="sl-cover" style="--sl-cover-min: 20rem">
		<div class="sl-stack sf-gap-sm">
			<p class="sf-loudness-1">Nothing here yet.</p>
			<RouterLink
				v-if="isAdmin"
				class="sf sf-button sf-loudness-2 sf-on-hover sf-size-xs"
				:to="{ name: 'editor' }"
			>
				Create a page named “Home”
			</RouterLink>
		</div>
	</div>
	<SfStatusDisplay v-else-if="loadFailed" state="error" message="This page couldn't be loaded." />
	<SfStatusDisplay v-else state="loading" />
</template>

<script setup lang="ts">
import PageContent from '#/components/PageContent.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import { useIsAdmin } from '#/composables/useIsAdmin'
import { HOME_SLUG, usePage } from '#/composables/usePage'
import { usePublicPageHead } from '#/composables/usePublicPageHead'

// The home page is a page with its own slug — edit it in the editor like any other.
const { page, notFound, loadFailed } = usePage(HOME_SLUG)
const isAdmin = useIsAdmin()
usePublicPageHead(() => ({ route: 'page', page: page.value }))
</script>
