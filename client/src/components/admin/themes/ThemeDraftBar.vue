<template>
	<!-- The frame's last child, so at the page's end it follows the footer and covers nothing. Its box
	     spans the screen, its content the page's column. -->
	<section ref="bar" aria-label="Unpublished changes" class="sl-inset sl-pin-bottom">
		<div
			class="sl-bleed sl-inset-line sf-depth-2 sf-size-sm sf-is-overlay sf-is-edge-bottom sf-is-edge-left sf-is-edge-right"
		>
			<div
				class="sl-split sl-collapse-sm sl-align-y-center sf-gap-md"
				style="--sl-template: 1fr auto"
			>
				<div class="words">
					<p class="sf-loudness-3">{{ changes || 'Unpublished changes' }}</p>
					<p
						class="sf-text-sm"
						:class="problem ? 'sf-variant-warning' : 'sf-loudness-1'"
						role="status"
					>
						{{ problem ?? 'Only you can see this until you publish it.' }}
					</p>
				</div>
				<div class="sl-cluster sf-gap-xs">
					<SfButton :disabled="isSaving" @click="onDiscard">Discard</SfButton>
					<SfButton
						:loudness="3"
						variant="primary"
						:disabled="problem !== undefined"
						:loading="isSaving"
						@click="onPublish"
						>Publish</SfButton
					>
				</div>
			</div>
		</div>
	</section>
</template>

<script setup lang="ts">
import SfButton from '#/components/ui/SfButton.vue'
import { useDraftPreview } from '#/composables/useDraftPreview'
import { useDraftPublish } from '#/composables/useDraftPublish'
import { useHeightVariable } from '#/composables/useHeightVariable'
import { useThemeDraft } from '#/composables/useThemeDraft'
import { computed, ref } from 'vue'

// An admin's unpublished changes to the site's themes, on every page but the editor while there are
// any (App.vue). While it's shown, the page is drawn with them.
const draft = useThemeDraft()
const { changes, isSaving, draftProblem } = draft
const { previewProblem } = useDraftPreview(draft)
const { onPublish, onDiscard } = useDraftPublish(draft)
const problem = computed(() => draftProblem.value ?? previewProblem.value)

// What sits at the screen's bottom keeps above it: toasts, a stored page's Edit button.
const bar = ref<HTMLElement | null>(null)
useHeightVariable('--theme-draft-bar-height', bar)
</script>

<style scoped>
@layer ui {
	/* A theme's name can be any length with no space in it. */
	.words {
		overflow-wrap: anywhere;
	}
}
</style>
