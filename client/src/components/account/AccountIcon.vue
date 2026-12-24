<template>
	<MaterialIcon :class="{ 'sf-color-accent_ink': signedIn }">{{
		signedIn ? 'account_circle' : 'person'
	}}</MaterialIcon>
</template>

<script setup lang="ts">
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import { signedIn } from '#/services/session'

// The account icon, as the account menu's first link shows it: the account circle while you're
// signed in, coloured in the accent's ink (a mark's colour, 3:1 on the page), and the person icon
// to log in. The shape tells the state, so it reads without colour.
</script>
