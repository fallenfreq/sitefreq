<template>
	<!-- The page's side margins (the inset), then the nav beside the page; stacked where the
	     site's sm stacks it, the nav a row of links above the page. The stack between is the
	     split's container: the split stacks by the width between the margins, the width the
	     nav's two lists ask too (responsive.md, "Which box is the container"). The page's side
	     can get narrower than what's in it, so a wide list scrolls in its own box (layout.md, "A
	     column narrower than what's in it"). The page's side is a stack, so a box in the page that
	     bleeds reaches the screen's edges once the split has stacked (side-margins.md). -->
	<div class="sl-inset">
		<div class="sl-stack">
			<div
				class="sl-split sl-collapse-sm sf-gap-lg"
				style="--sl-template: auto minmax(0, 1fr)"
			>
				<!-- The lists show and hide, not their links: a link that did would make its list a
				     container, sized by its column, so 0 wide (responsive.md, "The app's own
				     screens"). -->
				<nav :aria-label="label">
					<SfMenu class="sl-hide-below-sm">
						<li
							v-for="item in items"
							:key="item.title"
							:class="{ 'sl-stack sf-gap-2xs': item.children }"
						>
							<SiteNavMenuLink
								:item="item"
								:class="{ 'sf-on-ancestor': isAncestor(item) }"
							/>
							<SfMenu v-if="item.children" class="sf-is-nested">
								<li v-for="child in item.children" :key="child.title">
									<SiteNavMenuLink :item="child" />
								</li>
							</SfMenu>
						</li>
					</SfMenu>
					<ul class="sl-show-below-sm sl-cluster sf-gap-2xs">
						<li v-for="link in rowLinks" :key="link.title">
							<SiteNavItem :item="link" />
						</li>
					</ul>
				</nav>
				<div class="sl-stack"><slot /></div>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import SiteNavItem from '#/components/SiteNavItem.vue'
import SiteNavMenuLink from '#/components/SiteNavMenuLink.vue'
import SfMenu from '#/components/ui/SfMenu.vue'
import { sideMarginsGiven } from '#/components/ui/SfPageShell.vue'
import { useIsAncestor } from '#/composables/useIsAncestor'
import { computed, provide } from 'vue'
import type { NavLink } from './navItems'

type PageLink = NavLink & { to: string; action?: never }

// A section's nav down the side of its pages, the page beside it. It gives the page's side
// margins, so the page frame inside adds none (SfPageShell, `sideMarginsGiven`); a side nav
// inside a side nav's page would add them twice. Vue Router marks the page they're on.
const props = defineProps<{
	/** Its links, in order; a link's own links (one level) sit under it, indented. */
	items: (PageLink & { children?: PageLink[] })[]
	/** The name screen readers announce for the nav. */
	label: string
}>()
defineSlots<{
	/** The page. */
	default?(): unknown
}>()

provide(sideMarginsGiven, true)
const isAncestor = useIsAncestor()

// The row on a phone: each link, then its own links.
const rowLinks = computed(() =>
	props.items.flatMap(({ children, ...link }) => [link, ...(children ?? [])]),
)
</script>
