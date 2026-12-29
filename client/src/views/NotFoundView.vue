<template>
	<SfStatusDisplay state="error" message="Page not found." />
</template>

<script setup lang="ts">
// What a visitor sees at an address that shows nothing: no route matches it, or its page or
// collection isn't there. Signed out, the server answers it with 404 (appPage.ts).
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
</script>
