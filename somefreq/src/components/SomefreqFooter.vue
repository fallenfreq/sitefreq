<template>
	<BasicFooter :title>
		<a
			href="https://github.com/fallenfreq"
			target="_blank"
			rel="noopener noreferrer nofollow"
			aria-label="GitHub (opens in new tab)"
		>
			<FontAwesomeIcon size="xl" :icon="faGithub" />
		</a>
		<DarkModeSwitch :light="lightTheme" />
	</BasicFooter>
</template>

<script setup lang="ts">
import { faGithub } from '@fortawesome/free-brands-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { BasicFooter, DarkModeSwitch, useSiteSettings } from '@sitefreq/client'
import { useLightTheme } from '../lilac'

// Somefreq's footer: the plain footer with the owner's GitHub and the dark mode switch.
const { title } = useSiteSettings()
const lightTheme = useLightTheme()
</script>
