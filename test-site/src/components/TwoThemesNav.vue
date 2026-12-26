<template>
	<SiteNav :items="[]">
		<template #end>
			<DarkModeSwitch light="theme-dark" dark="theme-test" />
		</template>
	</SiteNav>
</template>

<script setup lang="ts">
import { DarkModeSwitch, SiteNav } from '@sitefreq/client'

// A nav whose dark mode switch changes between two themes the site gives, both built on Root. Dark is
// the light one, so a check tells the site's pair from the switch's own.
</script>
