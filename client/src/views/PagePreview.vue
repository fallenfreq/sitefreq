<template>
	<NotFoundView v-if="notFound" />
	<SfStatusDisplay v-else-if="loadFailed" state="error" message="This page couldn't be loaded." />
	<SfStatusDisplay v-else-if="!page" state="loading" />
	<template v-else>
		<!-- In the page's body, as a sheet is (StackableSheet.vue). -->
		<Teleport v-if="isAdmin" to="body">
			<RouterLink
				class="preview-edit sf sf-button sf-depth-2 sf-is-overlay sf-size-xs sf-on-hover"
				:to="{ name: 'editor-page', params: { slug: route.params['slug'] } }"
			>
				Edit
			</RouterLink>
		</Teleport>
		<SfPageShell>
			<PageContent :page="page" />
		</SfPageShell>
	</template>
</template>

<script setup lang="ts">
import PageContent from '#/components/PageContent.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import { useIsAdmin } from '#/composables/useIsAdmin'
import { usePage } from '#/composables/usePage'
import { usePublicPageHead } from '#/composables/usePublicPageHead'
import { paramString } from '#/utils/router'
import NotFoundView from '#/views/NotFoundView.vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const isAdmin = useIsAdmin()
const { page, notFound, loadFailed } = usePage(() => paramString(route.params['slug']))
usePublicPageHead(() => ({ route: 'page', page: page.value }))
</script>

<style scoped>
@layer ui {
	/* Floats over the page on the page's own margin, above the bar of unpublished theme changes while
	   it's shown. */
	.preview-edit {
		position: fixed;
		bottom: calc(var(--sf-spacing_page) + var(--theme-draft-bar-height, 0px));
		right: var(--sf-spacing_page);
		z-index: var(--z-toolbar);
	}
}
</style>
