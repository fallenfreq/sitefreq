<template>
	<SfPopover v-if="item.children" class="sf-size-xs" align="end" close-on-click>
		<template #trigger="trigger">
			<SfTooltip :text="item.iconOnly ? item.title : ''" placement="bottom">
				<button
					v-bind="trigger"
					type="button"
					:class="[barClassOf(item), { 'sf-on-ancestor': isAncestor(item) }]"
					:aria-label="item.iconOnly ? item.title : undefined"
				>
					<NavIcon v-if="item.iconOnly" :icon="item.icon" />
					<template v-else>
						{{ item.title }}
						<MaterialIcon>expand_more</MaterialIcon>
					</template>
				</button>
			</SfTooltip>
		</template>
		<SfMenu>
			<li v-for="child in item.children" :key="child.title">
				<SiteNavMenuLink :item="child" />
			</li>
		</SfMenu>
	</SfPopover>
	<SfTooltip v-else :text="item.iconOnly ? item.title : ''" placement="bottom">
		<RouterLink
			v-if="item.to"
			:to="item.to"
			:class="[barClassOf(item), 'sf-button']"
			exact-active-class="sf-on-current"
			:aria-label="item.iconOnly ? item.title : undefined"
		>
			<NavIcon v-if="item.iconOnly" :icon="item.icon" />
			<template v-else>{{ item.title }}</template>
		</RouterLink>
		<button
			v-else
			type="button"
			:class="barClassOf(item)"
			:aria-label="item.iconOnly ? item.title : undefined"
			@click="item.action?.()"
		>
			<NavIcon v-if="item.iconOnly" :icon="item.icon" />
			<template v-else>{{ item.title }}</template>
		</button>
	</SfTooltip>
</template>

<script setup lang="ts">
import SfTooltip from '#/components/SfTooltip.vue'
import SiteNavMenuLink from '#/components/SiteNavMenuLink.vue'
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import SfMenu from '#/components/ui/SfMenu.vue'
import SfPopover from '#/components/ui/SfPopover.vue'
import { useIsAncestor } from '#/composables/useIsAncestor'
import { NavIcon, type NavItem } from './navItems'

// One item in SiteNav's bar, or in SideNav's row on a phone: a link, a command, or a group that
// opens as a dropdown.
defineProps<{ item: NavItem }>()
const isAncestor = useIsAncestor()

// An item is one line of text, or holds only its icon.
const barClassOf = (item: NavItem) => [
	'sl-cluster sf-gap-2xs sf sf-is-contained sf-size-sm sf-on-hover sf-on-active',
	item.iconOnly ? 'sf-icon' : 'sf-single-line',
]
</script>
