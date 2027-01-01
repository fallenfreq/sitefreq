<template>
	<SfPageShell title="Logs">
		<template #actions>
			<label class="sl-cluster sf-gap-xs sf-text-sm">
				Problems only
				<SfSwitch v-model="problemsOnly" />
			</label>
		</template>
		<SfStatusDisplay v-if="notConnected" state="empty" :message="words(notConnected)">
			<RouterLink v-if="linkWords(notConnected)" class="sf" to="/admin/hosting">{{
				linkWords(notConnected)
			}}</RouterLink>
		</SfStatusDisplay>
		<template v-else>
			<p class="sf-text-sm sf-loudness-1">
				The site's recent logs, newest first. An entry takes up to a minute to arrive.
			</p>
			<AdminList
				:loading="isPending"
				:load-failed="isLoadingError"
				:empty="!rows.length"
				:empty-message="problemsOnly ? 'No problems logged.' : 'Nothing logged.'"
			>
				<template #header>
					<th class="sf">Time</th>
					<th class="sf">Level</th>
					<th class="sf">From</th>
					<th class="sf">Message</th>
					<th class="sf">Address</th>
				</template>
				<tr v-for="(row, at) in rows" :key="at" class="sf">
					<td class="sf sf-single-line">{{ timeOf(row.time) }}</td>
					<td class="sf" :class="levels[row.level].variant">
						{{ levels[row.level].words }}
					</td>
					<td class="sf">{{ sources[row.from] }}</td>
					<!-- pre-line: a server's line can be several lines. -->
					<td class="sf logs-words" style="white-space: pre-line">{{ row.message }}</td>
					<td class="sf logs-words">{{ row.address }}</td>
				</tr>
			</AdminList>
			<div v-if="hasNextPage" class="sl-cluster sl-align-x-center">
				<SfButton :loudness="2" :loading="isFetchingNextPage" @click="fetchNextPage()">
					Show older
				</SfButton>
			</div>
		</template>
	</SfPageShell>
</template>

<script setup lang="ts">
import AdminList from '#/components/admin/AdminList.vue'
import SfButton from '#/components/ui/SfButton.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import SfSwitch from '#/components/ui/SfSwitch.vue'
import { useLogs, type LogRow, type NotConnected } from '#/services/logs'
import { ref } from 'vue'
import { RouterLink } from 'vue-router'

// The site's recent logs (docs/hosting.md, "Logs"). Problems only at first: most entries are
// routine, and the page is opened to find what went wrong. A read that fails says why as any
// does (config/queryClient.ts).
const problemsOnly = ref(true)
const {
	rows,
	notConnected,
	isPending,
	isLoadingError,
	hasNextPage,
	isFetchingNextPage,
	fetchNextPage,
} = useLogs(problemsOnly)

// Why they can't be shown, from the site's connection to its host (docs/hosting.md, "The site's key
// to its host"), and the way on: the Hosting page, unless a refused key is the hosting's settings',
// replaced there.
function words(why: NotConnected): string {
	switch (why.why) {
		case 'not-connected':
			return "This site's logs aren't connected, so they can't be shown here. Connecting them is in the hosting guide."
		case 'none':
			return "The site's logs are read with its key to its host, which hasn't been added yet."
		case 'host-missing':
			return "The site's logs are read with its key to its host, set in the hosting's settings, and some of it is missing there."
		case 'refused':
			return `${why.refusal}.${why.setInHost ? " Replace it in the hosting's settings." : ''}`
	}
}
function linkWords(why: NotConnected): string | null {
	switch (why.why) {
		case 'not-connected':
			return null
		case 'none':
			return 'Add the key on the Hosting page'
		case 'host-missing':
			return "See what's missing on the Hosting page"
		case 'refused':
			return why.setInHost ? null : 'Replace the key on the Hosting page'
	}
}

const levels: Record<LogRow['level'], { words: string; variant: string }> = {
	error: { words: 'Error', variant: 'sf-variant-danger' },
	warning: { words: 'Warning', variant: 'sf-variant-warning' },
	info: { words: 'Info', variant: '' },
}

const sources: Record<LogRow['from'], string> = {
	server: 'Server',
	browser: 'Browser',
	deployment: 'Deployment',
}

const time = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' })
const timeOf = (ms: number) => time.format(ms)
</script>

<style scoped>
@layer ui {
	/* A message or an address can be long with no space in it (a request's query, a stack). */
	.logs-words {
		overflow-wrap: anywhere;
	}
}
</style>
