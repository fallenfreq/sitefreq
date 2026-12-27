<template>
	<div class="font-picker" @mousedown.stop>
		<div class="fp-section">
			<span class="fp-label sf-loudness-1">{{ sectionName('fontFamily') }}</span>
			<div class="fp-row">
				<SfChip
					size="xs"
					:title="`Default ${TEXT_LOOK_WORDS.fontFamily}`"
					:selected="!activeFamily"
					@mousedown.prevent
					@click="pickFamily(null)"
				>
					×
				</SfChip>
				<SfChip
					v-for="f in families"
					:key="f.name"
					size="xs"
					:selected="activeFamily === f.name"
					:style="{ fontFamily: f.value }"
					:title="f.label"
					@mousedown.prevent
					@click="pickFamily(f.name)"
				>
					Aa
				</SfChip>
			</div>
		</div>

		<div class="fp-section">
			<span class="fp-label sf-loudness-1">{{ sectionName('fontSize') }}</span>
			<div class="fp-row">
				<SfChip
					size="xs"
					:title="`Default ${TEXT_LOOK_WORDS.fontSize}`"
					:selected="!activeSize"
					@mousedown.prevent
					@click="pickSize(null)"
				>
					×
				</SfChip>
				<SfChip
					v-for="s in sizes"
					:key="s.name"
					size="xs"
					:selected="activeSize === s.name"
					:title="s.value"
					@mousedown.prevent
					@click="pickSize(s.name)"
				>
					{{ s.label }}
				</SfChip>
			</div>
		</div>

		<div class="fp-section">
			<span class="fp-label sf-loudness-1">{{ sectionName('lineHeight') }}</span>
			<div class="fp-row">
				<SfChip
					size="xs"
					:title="`Default ${TEXT_LOOK_WORDS.lineHeight}`"
					:selected="!activeLeading"
					@mousedown.prevent
					@click="pickLeading(null)"
				>
					×
				</SfChip>
				<SfChip
					v-for="l in leading"
					:key="l.name"
					size="xs"
					:selected="activeLeading === l.name"
					:title="`line-height: ${l.value}`"
					@mousedown.prevent
					@click="pickLeading(l.name)"
				>
					{{ l.label }}
				</SfChip>
			</div>
		</div>

		<div class="fp-section">
			<span class="fp-label sf-loudness-1">{{ sectionName('letterSpacing') }}</span>
			<div class="fp-row">
				<SfChip
					size="xs"
					:title="`Default ${TEXT_LOOK_WORDS.letterSpacing}`"
					:selected="!activeTracking"
					@mousedown.prevent
					@click="pickTracking(null)"
				>
					×
				</SfChip>
				<SfChip
					v-for="t in tracking"
					:key="t.name"
					size="xs"
					:selected="activeTracking === t.name"
					:title="`letter-spacing: ${t.value}`"
					@mousedown.prevent
					@click="pickTracking(t.name)"
				>
					{{ t.label }}
				</SfChip>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import SfChip from '#/components/SfChip.vue'
import { useThemeTokensStore } from '#/stores/themeTokensStore'
import { SIZE_TO_LEADING, useFontPalette, type FontLooks } from '#/utils/editor/fontPalette'
import { SIZES, type LookSetting } from '@sitefreq/design-system/textLooks'
import { TEXT_LOOK_WORDS } from '@sitefreq/shared/textLookWords'
import { ref, watch } from 'vue'

// Each section is named as the validator's messages name its look ("Line height").
const sectionName = (setting: LookSetting) => {
	const word = TEXT_LOOK_WORDS[setting]
	return word.charAt(0).toUpperCase() + word.slice(1)
}

// Each a step name ('2', 'lg'), or none.
const props = defineProps<{
	fontFamily: string | null
	fontSize: string | null
	lineHeight: string | null
	letterSpacing: string | null
}>()

const store = useThemeTokensStore()
const { families, sizes, leading, tracking } = useFontPalette(() => props)

// A pick sends only what it changes: a size, with its paired line height.
const emit = defineEmits<{ commit: [looks: Partial<FontLooks>] }>()

const activeFamily = ref<string | null>(null)
const activeSize = ref<string | null>(null)
const activeLeading = ref<string | null>(null)
const activeTracking = ref<string | null>(null)

watch(
	() => [props.fontFamily, props.fontSize, props.lineHeight, props.letterSpacing] as const,
	([fam, size, lead, track]) => {
		activeFamily.value = fam
		activeSize.value = size
		activeLeading.value = lead
		activeTracking.value = track
	},
	{ immediate: true },
)

const pickFamily = (name: string | null) => {
	activeFamily.value = name
	emit('commit', { fontFamily: name })
}

const pickSize = (name: string | null) => {
	activeSize.value = name
	// A size brings its line height when that is offered (not deprecated); else, as with no size,
	// none.
	const size = SIZES.find((s) => s === name)
	const paired = size && SIZE_TO_LEADING[size]
	const offered = store.rangeChoices('leading', null).some((choice) => choice.name === paired)
	activeLeading.value = paired && offered ? paired : null
	emit('commit', { fontSize: name, lineHeight: activeLeading.value })
}

const pickLeading = (name: string | null) => {
	activeLeading.value = name
	emit('commit', { lineHeight: name })
}

const pickTracking = (name: string | null) => {
	activeTracking.value = name
	emit('commit', { letterSpacing: name })
}
</script>

<style scoped>
@layer ui {
	.font-picker {
		display: flex;
		flex-direction: column;
		gap: var(--sf-gap, var(--sf-spacing-xs));
		min-width: 240px;
	}

	.fp-section {
		display: flex;
		flex-direction: column;
		gap: var(--sf-gap, var(--sf-spacing-2xs));
	}

	.fp-row {
		display: flex;
		align-items: center;
		gap: var(--sf-gap, var(--sf-spacing-2xs));
		flex-wrap: wrap;
	}
}
</style>
