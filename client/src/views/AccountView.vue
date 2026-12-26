<script lang="ts" setup>
import AccountDetailsCard from '#/components/account/AccountDetailsCard.vue'
import AccountHeader from '#/components/account/AccountHeader.vue'
import EmailChangeCard from '#/components/account/EmailChangeCard.vue'
import OwnThemes from '#/components/OwnThemes.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import { useAccountProfile } from '#/composables/useAccountProfile'

const { data: profile, isPending } = useAccountProfile()
</script>

<template>
	<SfStatusDisplay v-if="isPending" state="loading" />
	<SfStatusDisplay v-else-if="!profile" state="error" message="Unable to load account data." />
	<SfPageShell v-else>
		<template #header>
			<AccountHeader :profile="profile" />
		</template>
		<AccountDetailsCard :profile="profile" />
		<EmailChangeCard :profile="profile" />
		<section class="sf-depth-1 sl-stack sf-gap-md">
			<h2 class="sf-heading-2">Light and dark</h2>
			<p>The themes you see this site in. The dark mode switch changes between the two.</p>
			<OwnThemes />
		</section>
	</SfPageShell>
</template>
