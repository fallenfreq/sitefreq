<template>
	<!-- The items of a menu, in a popover ("⋮", the site's nav menus, the toolbar's pickers) or on
	     the page (a side nav's list), so every menu spaces them alike. Each row is an SfMenuItem
	     in its own <li>; a divider between groups of rows is
	     <li aria-hidden="true"><hr class="sf" /></li>, hidden from screen readers
	     as the rows' text says what they are. It's as wide as its items: as a direct child of a
	     popover's scroll area it's never a container, so items that show or hide by width query
	     the next box out (in the editor's "⋮", its bar). To query a width of its own, put it in a
	     box with that width (docs/design-system/essentials/responsive.md, "A popover is in the
	     top layer"). -->
	<menu class="menu-list sl-stack sf-gap-2xs">
		<slot />
	</menu>
</template>

<style>
@layer ui {
	/* A closed group's items count towards the menu's width, as a select is as wide as its
	   longest option, so opening one doesn't change it (from Safari 18.4). They take no room
	   (flow-root keeps their margins in too) and stay hidden, from the keyboard and screen
	   readers as well. */
	.menu-list > li > details:not([open])::details-content {
		content-visibility: visible;
		visibility: hidden;
		block-size: 0;
		overflow: clip;
		display: flow-root;
	}
}
</style>
