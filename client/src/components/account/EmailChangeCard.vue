<script lang="ts" setup>
import FormField from '#/components/input/FormField.vue'
import SfButton from '#/components/ui/SfButton.vue'
import { type AccountProfile } from '#/composables/useAccountProfile'
import { useEmailChange } from '#/composables/useEmailChange'
import { computed } from 'vue'

const props = defineProps<{ profile: AccountProfile }>()
const {
	newEmail,
	confirmEmail,
	pendingEmail,
	verificationCode,
	emailStatus,
	emailError,
	resendSent,
	requestEmailChange,
	confirmIdentity,
	verifyEmailCode,
	resendEmailCode,
	cancelEmailChange,
} = useEmailChange(props.profile)

const mismatch = computed(() => !!confirmEmail.value && newEmail.value !== confirmEmail.value)
// Each button's disabled state and its hover read from one value.
const canRequest = computed(
	() =>
		emailStatus.value !== 'sending'
		&& !!newEmail.value
		&& newEmail.value === confirmEmail.value,
)
const canVerify = computed(() => emailStatus.value !== 'verifying' && !!verificationCode.value)
</script>

<template>
	<section class="sf-depth-1 sl-stack sf-gap-md">
		<h2 class="sf-heading-2">Email</h2>
		<div class="sl-cluster sf-gap-sm">
			<span>{{ profile.email }}</span>
			<span
				v-if="profile.emailVerified"
				class="sf-status sf-single-line sf-size-2xs sf-loudness-3 sf-variant-success"
			>
				Verified
			</span>
			<span
				v-else
				class="sf-status sf-single-line sf-size-2xs sf-loudness-3 sf-variant-warning"
			>
				Unverified
			</span>
		</div>

		<template v-if="emailStatus === 'idle' || emailStatus === 'sending'">
			<div class="sl-columns sl-collapse-sm sf-gap-sm">
				<FormField v-slot="{ control }" label="New email address">
					<input v-model="newEmail" type="email" class="sf sf-field" v-bind="control" />
				</FormField>
				<FormField
					v-slot="{ control }"
					label="Confirm new email address"
					:problem="mismatch ? 'Addresses do not match' : null"
				>
					<input
						v-model="confirmEmail"
						type="email"
						class="sf sf-field"
						v-bind="control"
					/>
				</FormField>
			</div>
			<p
				v-if="newEmail && newEmail === confirmEmail"
				class="sf-depth-1 sf-loudness-2 sf-variant-warning sf-text-sm"
			>
				This change takes effect immediately. If you cannot access the verification email
				sent to {{ newEmail }}, you will be locked out until an admin resets your address.
			</p>
			<div class="sl-cluster sf-gap-sm">
				<SfButton
					:loudness="3"
					variant="primary"
					:loading="emailStatus === 'sending'"
					:disabled="!canRequest"
					@click="requestEmailChange"
				>
					{{ emailStatus === 'sending' ? 'Sending…' : 'Request change' }}
				</SfButton>
			</div>
			<!-- pre-line: an error can be several lines, one for each field. -->
			<p
				v-if="emailError"
				class="sf-text-sm sf-variant-danger"
				role="alert"
				style="white-space: pre-line"
			>
				{{ emailError }}
			</p>
		</template>

		<template v-else-if="emailStatus === 'confirm'">
			<p class="sf-text-sm sf-loudness-1">
				To change your email, confirm it's you first: sign in again, then make the change.
			</p>
			<div class="sl-cluster sf-gap-sm">
				<SfButton :loudness="3" variant="primary" @click="confirmIdentity">
					Confirm it's you
				</SfButton>
				<SfButton :loudness="2" @click="cancelEmailChange"> Cancel </SfButton>
			</div>
		</template>

		<template v-else-if="emailStatus === 'code' || emailStatus === 'verifying'">
			<p class="sf-text-sm sf-loudness-1">
				A verification code has been sent to <strong>{{ pendingEmail }}</strong>. Your
				current email remains active until you verify the new one.
			</p>
			<div class="sl-cluster sl-align-y-end sf-gap-sm">
				<FormField v-slot="{ control }" class="verification-code" label="Verification code">
					<input
						v-model="verificationCode"
						class="sf sf-field"
						autocomplete="one-time-code"
						v-bind="control"
					/>
				</FormField>
				<SfButton
					:loudness="3"
					variant="primary"
					:loading="emailStatus === 'verifying'"
					:disabled="!canVerify"
					@click="verifyEmailCode"
				>
					{{ emailStatus === 'verifying' ? 'Verifying…' : 'Verify' }}
				</SfButton>
				<SfButton :loudness="2" @click="cancelEmailChange"> Cancel </SfButton>
			</div>
			<div class="sl-cluster sl-align-y-center sf-gap-sm">
				<SfButton :loudness="2" size="xs" @click="resendEmailCode"> Resend code </SfButton>
				<span v-if="resendSent" class="sf-text-sm sf-variant-success" role="status">
					Code resent to {{ pendingEmail }}
				</span>
			</div>
			<p
				v-if="emailError"
				class="sf-text-sm sf-variant-danger"
				role="alert"
				style="white-space: pre-line"
			>
				{{ emailError }}
			</p>
		</template>

		<div v-else-if="emailStatus === 'done'" class="sl-cluster sl-align-y-center sf-gap-sm">
			<p class="sf-text-sm sf-variant-success" role="status">
				Email updated to {{ pendingEmail }}.
			</p>
			<SfButton :loudness="2" size="xs" @click="cancelEmailChange"> Change again </SfButton>
		</div>
	</section>
</template>

<style scoped>
@layer ui {
	/* The code field takes the row's spare space; the buttons sit beside it until the
	   row is too narrow, then wrap below. */
	.verification-code {
		flex: 1;
		min-width: 12rem;
	}
}
</style>
