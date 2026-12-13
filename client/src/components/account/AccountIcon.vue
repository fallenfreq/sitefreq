<template>
	<MaterialIcon :class="{ 'sf-variant-primary': signedIn }">account_circle</MaterialIcon>
</template>

<script setup lang="ts">
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import { signedIn } from '#/services/session'

// The account icon, in the brand colour while you're signed in.
</script>
