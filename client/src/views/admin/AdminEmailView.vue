<template>
	<SfPageShell title="Email">
		<SfStatusDisplay v-if="isPending" state="loading" />
		<SfStatusDisplay
			v-else-if="!data"
			state="error"
			message="The site's email settings couldn't be loaded."
		/>
		<div v-else class="email-settings sl-stack sf-gap-lg">
			<section
				class="sf-depth-1 sf-flush sl-stack sf-gap-none sf-divide-y"
				aria-labelledby="sending"
			>
				<div v-if="isSettingUp" class="sl-stack sf-size-md sf-gap-md">
					<h2 id="sending" class="sf-heading-3">Set up email</h2>
					<SettingForm :save="setUpNow" save-button-label="Turn on" @close="closeSetUp">
						<SentWithFields
							v-if="choices.length > 1"
							v-model="sentWith"
							:ways="choices"
						/>
						<MailAccountFields v-if="sentWith === 'mailAccount'" v-model="account" />
						<FromFields v-model="from" />
					</SettingForm>
				</div>
				<div v-else class="sl-stack sf-size-md">
					<div
						class="sl-split sl-align-y-center sf-gap-md"
						style="--sl-template: minmax(0, 1fr) auto"
					>
						<div class="sl-stack sf-gap-none">
							<h2 id="sending" class="sf-heading-3">Send email from this site</h2>
							<p v-if="!settings" class="sf-text-sm sf-loudness-1">
								{{
									choices.includes('cloudflare')
										? 'With Cloudflare or your own mail account'
										: 'With your own mail account: Zoho, Gmail or any SMTP'
								}}
							</p>
						</div>
						<SfSwitch
							v-if="settings"
							ref="onOrSetUp"
							:model-value="settings.isOn"
							aria-labelledby="sending"
							@update:model-value="turn.mutate"
						/>
						<SfButton v-else ref="onOrSetUp" @click="startSetUp">Set up</SfButton>
					</div>
				</div>
				<template v-if="settings?.isOn">
					<EditableSetting
						label="Sent with"
						:value="wayNames[settings.sentWith]"
						:save="saveWay"
						@open="takeWay(settings)"
					>
						<template #detail>
							<template v-if="notReady && 'keyProblem' in notReady">
								{{ hostKeyWords(notReady.keyProblem, USES_THE_KEY) }}
								<RouterLink
									v-if="hostKeyLink(notReady.keyProblem)"
									class="sf"
									to="/admin/hosting"
									>{{ hostKeyLink(notReady.keyProblem) }}</RouterLink
								>
							</template>
							<template v-else-if="notReady">
								{{ notReady.words }}
								<a
									v-if="notReady.hostLink"
									class="sf"
									:href="notReady.hostLink.address"
									target="_blank"
									rel="noopener"
									>{{ notReady.hostLink.words }}</a
								>
							</template>
							<!-- Why is said as for any read that fails (config/queryClient.ts). -->
							<template v-else-if="state.isError.value">
								Its state couldn't be loaded.
							</template>
							<template v-else-if="settings.sentWith === 'mailAccount'">
								{{ settings.mailAccount?.server }}
							</template>
							<template v-else-if="state.data.value">Ready</template>
						</template>
						<SentWithFields
							v-if="choices.length > 1"
							v-model="sentWith"
							:ways="choices"
						/>
						<MailAccountFields
							v-if="sentWith === 'mailAccount'"
							v-model="account"
							:is-saved="settings.mailAccount !== null"
						/>
					</EditableSetting>
					<EditableSetting
						label="From"
						:value="settings.fromName"
						:save="() => saveFrom(from)"
						@open="takeFrom(settings)"
					>
						<template #detail>{{ settings.fromAddress }}</template>
						<FromFields v-model="from" />
					</EditableSetting>
					<div class="sl-stack sf-size-md">
						<div
							class="sl-split sl-align-y-center sf-gap-md"
							style="--sl-template: minmax(0, 1fr) auto"
						>
							<!-- Always here, so a screen reader hears what comes to be in it. -->
							<p
								class="email-test sf-text-sm"
								:class="
									testEmail.isError.value
										? 'sf-variant-danger'
										: 'sf-variant-success'
								"
								role="status"
							>
								{{ howTestWent }}
							</p>
							<SfButton
								:loading="testEmail.isPending.value"
								@click="testEmail.mutate()"
							>
								{{ testEmail.isError.value ? 'Try again' : 'Send a test' }}
							</SfButton>
						</div>
					</div>
				</template>
			</section>

			<section
				v-if="settings?.isOn"
				class="sf-depth-1 sf-flush sl-stack sf-gap-none sf-divide-y"
				aria-labelledby="alerts"
			>
				<div class="sl-stack sf-size-md sf-gap-none">
					<h2 id="alerts" class="sf-heading-3">Alerts</h2>
					<p class="sf-text-sm sf-loudness-1">
						Problems with the site, such as a failed update
					</p>
				</div>
				<EditableSetting
					label="Send to"
					:value="alertsTo || 'Nobody yet'"
					:save="() => savePeople({ kind: 'siteProblem', addresses: [typedAlertsTo] })"
					@open="takeAlertsTo"
				>
					<template v-if="state.data.value?.waiting" #detail>{{
						state.data.value.waiting.words
					}}</template>
					<FormField v-slot="{ control }" label="Send to">
						<SfTextField
							v-model="typedAlertsTo"
							type="email"
							required
							v-bind="control"
						/>
					</FormField>
				</EditableSetting>
			</section>
		</div>
	</SfPageShell>
</template>

<script setup lang="ts">
import EditableSetting from '#/components/admin/EditableSetting.vue'
import FromFields from '#/components/admin/email/FromFields.vue'
import MailAccountFields, {
	type TypedMailAccount,
} from '#/components/admin/email/MailAccountFields.vue'
import SentWithFields, { wayNames } from '#/components/admin/email/SentWithFields.vue'
import SettingForm from '#/components/admin/SettingForm.vue'
import FormField from '#/components/input/FormField.vue'
import SfButton from '#/components/ui/SfButton.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import SfSwitch from '#/components/ui/SfSwitch.vue'
import SfTextField from '#/components/ui/SfTextField.vue'
import { useSettingForm } from '#/composables/useSettingForm'
import {
	type EmailFrom,
	type SentWith,
	useEmailChanges,
	useEmailSettings,
	useEmailState,
	useTestEmail,
} from '#/services/email'
import { errorMessage } from '#/services/errors'
import { hostKeyLink, hostKeyWords } from '#/services/hostKey'
import { computed, ref, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'

// The site's email (docs/hosting.md, "Email"): a summary, whose boxes show only while it's changed.
const { data, isPending } = useEmailSettings()
const { setUp, changeWay, saveFrom, savePeople, turn } = useEmailChanges()
const settings = computed(() => data.value?.settings ?? null)
// Whether the way saved is ready, asked for on its own so the page loads from the site's own data.
const state = useEmailState(() => settings.value?.isOn ?? false)

// The ways the site offers.
const choices = computed<SentWith[]>(() => data.value?.ways ?? [])
const sentWith = ref<SentWith | null>(null)

// How the last test went is about the settings as they were, so changing one clears it.
const testEmail = useTestEmail()

const account = ref<TypedMailAccount>({ server: '', port: '465', userName: '', password: '' })
const from = ref<EmailFrom>({ fromName: '', fromAddress: '' })
function takeAccount(saved: { server: string; port: number; userName: string }) {
	account.value = { ...saved, port: String(saved.port), password: '' }
	testEmail.reset()
}
function takeFrom({ fromName, fromAddress }: EmailFrom) {
	from.value = { fromName, fromAddress }
	testEmail.reset()
}
const noAccount = { server: '', port: 465, userName: '' }
// The way a form starts at: the one saved while it's offered; else unchosen, so nobody is steered,
// unless only one is offered.
function startingWay(saved: SentWith | null): SentWith | null {
	if (saved && choices.value.includes(saved)) return saved
	const [only, ...others] = choices.value
	return only && !others.length ? only : null
}
function takeWay(saved: { sentWith: SentWith; mailAccount: typeof noAccount | null }) {
	sentWith.value = startingWay(saved.sentWith)
	takeAccount(saved.mailAccount ?? noAccount)
}

// Closed, focus goes to the switch once it's set up, or back to Set up.
const {
	isOpen: isSettingUp,
	open: openSetUp,
	close: closeSetUp,
} = useSettingForm(useTemplateRef('onOrSetUp'))
function startSetUp() {
	sentWith.value = startingWay(null)
	takeAccount(noAccount)
	takeFrom({ fromName: data.value?.startsFrom ?? '', fromAddress: '' })
	openSetUp()
}
const typed = () => ({ ...account.value, port: Number(account.value.port) })
// The way chosen; its radios are required, so a form is sent only with one.
function chosen() {
	if (sentWith.value === null) throw new Error('No way of sending is chosen')
	return sentWith.value
}
function setUpNow() {
	const way = chosen()
	return setUp(
		way === 'mailAccount'
			? { sentWith: way, ...typed(), ...from.value }
			: { sentWith: way, ...from.value },
	)
}
function saveWay() {
	const way = chosen()
	return changeWay(
		way === 'mailAccount'
			? { sentWith: way, ...typed(), password: account.value.password || null }
			: { sentWith: way },
	)
}

// What the key to the host is used for here, in the words that say why it can't be.
const USES_THE_KEY = "The site's email is set up"

// What the way saved needs before it sends, or null: it's ready, or that isn't known yet.
const notReady = computed(() => {
	const wayState = state.data.value?.state
	return wayState && !wayState.ready ? wayState : null
})

const alertsTo = computed(() => data.value?.people.siteProblem.join(', ') ?? '')
const typedAlertsTo = ref('')
function takeAlertsTo() {
	typedAlertsTo.value = alertsTo.value
	testEmail.reset()
}

const howTestWent = computed(() => {
	if (testEmail.error.value) return `Test not sent. ${errorMessage(testEmail.error.value)}`
	const sentTo = testEmail.data.value?.sentTo
	return sentTo ? `Test sent to ${sentTo.join(', ')}` : ''
})
</script>

<style scoped>
@layer ui {
	/* A setting and its button stay near enough to read as one line. */
	.email-settings {
		inline-size: 100%;
		max-inline-size: 45rem;
	}
	.email-test {
		overflow-wrap: anywhere;
	}
}
</style>
