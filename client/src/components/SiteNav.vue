<template>
	<!-- The nav is the container: its links give way to a menu button when it is narrow.
	     The brand takes the room there is; each thing that shows after it makes a column of its own, so
	     what's hidden, or draws nothing, leaves no gap. -->
	<nav
		class="site-nav sl-columns sl-align-y-center sf-gap-sm sf-depth-1"
		style="--sl-cols: 1fr"
		:aria-label="label"
	>
		<div><slot name="brand" /></div>

		<ul v-if="inlineItems.length" class="nav-links sl-cluster sf-gap-2xs sl-hide-below-sm">
			<li v-for="(item, at) in inlineItems" :key="at">
				<SiteNavItem :item="item" />
			</li>
		</ul>

		<ul v-if="alwaysShownItems.length" class="nav-links sl-cluster sf-gap-2xs">
			<li v-for="(item, at) in alwaysShownItems" :key="at">
				<SiteNavItem :item="item" />
			</li>
		</ul>

		<slot name="end" />

		<div v-if="inlineItems.length" class="sl-show-below-sm">
			<SfPopover class="sf-size-xs" align="end" close-on-click>
				<template #trigger="trigger">
					<SfTooltip text="Menu" placement="bottom">
						<button
							v-bind="trigger"
							type="button"
							class="nav-icon-btn sf sf-icon sf-is-contained sf-size-sm sf-on-hover sf-on-active"
							aria-label="Menu"
						>
							<MaterialIcon>menu</MaterialIcon>
						</button>
					</SfTooltip>
				</template>
				<SfMenu>
					<li v-for="(item, at) in inlineItems" :key="at">
						<details v-if="item.children" :open="isAncestor(item)">
							<SfMenuItem
								as="summary"
								:class="{ 'sf-on-ancestor': isAncestor(item) }"
							>
								<NavIcon :icon="item.icon" />
								{{ item.title }}
								<template #end>
									<MaterialIcon class="nav-chevron">expand_more</MaterialIcon>
								</template>
							</SfMenuItem>
							<SfMenu class="sf-is-nested">
								<li v-for="(child, childAt) in item.children" :key="childAt">
									<SiteNavMenuLink :item="child" />
								</li>
							</SfMenu>
						</details>
						<SiteNavMenuLink v-else :item="item" />
					</li>
				</SfMenu>
			</SfPopover>
		</div>
	</nav>
</template>

<script lang="ts">
/**
 * A site's main nav. Its items go in as data: links, commands and groups, which open as a
 * dropdown. When the nav is narrow, every item but the always-shown ones moves into a menu, where
 * groups expand in place. Filter the list (signed in or not) before passing it. The account button
 * comes after the items, always: a main nav is where people look for sign-in.
 */
export default {}
</script>

<script setup lang="ts">
import SfTooltip from '#/components/SfTooltip.vue'
import SiteNavItem from '#/components/SiteNavItem.vue'
import SiteNavMenuLink from '#/components/SiteNavMenuLink.vue'
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import SfMenu from '#/components/ui/SfMenu.vue'
import SfMenuItem from '#/components/ui/SfMenuItem.vue'
import SfPopover from '#/components/ui/SfPopover.vue'
import { useIsAncestor } from '#/composables/useIsAncestor'
import { signedIn } from '#/services/session'
import { computed, markRaw } from 'vue'
import AccountIcon from './account/AccountIcon.vue'
import { accountLinks } from './account/accountLinks'
import { NavIcon, type NavItem } from './navItems'

const props = withDefaults(
	defineProps<{
		/** Its links, commands and groups, in order. */
		items: NavItem[]
		/** The name screen readers announce for the nav. */
		label?: string | undefined
	}>(),
	{ label: 'Main' },
)
defineSlots<{
	/** The site's name or logo, at the start. */
	brand?(): unknown
	/** Anything after the links and the account button, such as a DarkModeSwitch. */
	end?(): unknown
}>()

const isAncestor = useIsAncestor()
const items = computed<NavItem[]>(() => [
	...props.items,
	{
		// Named as the menu's own first link: Account signed in, Log in signed out.
		title: signedIn.value ? 'Account' : 'Log in',
		icon: markRaw(AccountIcon),
		iconOnly: true,
		alwaysShown: true,
		children: accountLinks.value,
	},
])
const inlineItems = computed(() => items.value.filter((item) => !item.alwaysShown))
const alwaysShownItems = computed(() => items.value.filter((item) => item.alwaysShown))
</script>

<style>
@layer ui {
	/* As wide as what it's in, even in a box that fits its content (a Cover): it's a container, which
	   takes no width from its own. */
	.site-nav {
		inline-size: 100%;
		grid-auto-flow: column;
	}

	.nav-icon-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	/* The chevron, at the row's end, turns as its group opens. */
	.site-nav [popover] details[open] > summary .nav-chevron {
		rotate: 180deg;
	}
	/* A group's links sit just under its heading; the theme marks them as nested. */
	.site-nav [popover] details > menu {
		margin-block-start: var(--sf-spacing-2xs);
	}
}
</style>
