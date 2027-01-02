<template>
	<div class="code-field">
		<!-- For full screen it moves into the dialog, the code and its Undo as they were. The dialog is
		     beside it, not in the page's body: a press there would count as outside the panel the
		     field is in, and close it. -->
		<Teleport :to="screen" :disabled="!isFullScreen">
			<div
				class="code-field__frame sf-content-frame sf-on-focus-within hljs"
				:class="control['class']"
			>
				<CodeBox
					ref="box"
					v-model="code"
					class="code-field__code"
					:language="language"
					:attributes="attributes"
					:size="isFullScreen ? 'lg' : size"
					:problems-in="problemsIn"
				/>
				<!-- Beside the code, so they never cover it. -->
				<div class="code-field__actions">
					<SfOverflowMenu tooltip="Code options">
						<li><WrapLinesMenuItem /></li>
						<li><ShowScrollbarsMenuItem /></li>
					</SfOverflowMenu>
					<SfIconButton
						class="sf-is-contained"
						:loudness="1"
						:icon="isFullScreen ? 'exit-full-screen' : 'full-screen'"
						:tooltip="isFullScreen ? 'Exit full screen' : 'Full screen'"
						@click="isFullScreen = !isFullScreen"
					/>
				</div>
			</div>
		</Teleport>
		<ModalScreen
			:open="isFullScreen"
			:aria-label="control['aria-label']"
			:aria-labelledby="control['aria-labelledby']"
			@close="isFullScreen = false"
		>
			<div
				ref="screen"
				class="code-field__screen sf-text-base"
				@mousedown.self="isFullScreen = false"
			/>
		</ModalScreen>
	</div>
</template>

<script setup lang="ts">
import type { ControlAttributes } from '#/components/input/controlAttributes'
import ModalScreen from '#/components/ModalScreen.vue'
import type { ButtonSize } from '#/components/ui/SfButton.vue'
import SfIconButton from '#/components/ui/SfIconButton.vue'
import SfOverflowMenu from '#/components/ui/SfOverflowMenu.vue'
import type { languages } from '#/config/editor/lowlight'
import type { CodeProblem } from '#/editor/extensions/codeProblems'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import CodeBox from './CodeBox.vue'
import ShowScrollbarsMenuItem from './ShowScrollbarsMenuItem.vue'
import WrapLinesMenuItem from './WrapLinesMenuItem.vue'

// Code as a field: a frame round the part typed in and its buttons, which can fill the screen. `hljs`
// is the code colouring's own class, for its background and text colour.
const code = defineModel<string>({ required: true })
const { control } = defineProps<{
	language: keyof typeof languages
	/** Its attributes: what a form's field gives its control (FormField.vue), or its own. */
	control: ControlAttributes
	/** The space round the code, where the theme's own is too much. */
	size?: ButtonSize
	/** What's wrong in it, marked where it is once typing stops. */
	problemsIn?: (code: string) => readonly CodeProblem[]
}>()

const box = useTemplateRef('box')
// The frame stands for what's in it, so it wears the field's class (it's wrong).
const attributes = computed(() => ({ ...control, class: 'code-field__typed' }))

const focus = () => box.value?.focus()
defineExpose({ focus })

const screen = useTemplateRef('screen')
const isFullScreen = ref(false)
// Moved, it lets go of the keys.
watch(isFullScreen, async () => {
	await nextTick()
	focus()
})
</script>

<style>
@layer ui {
	/* As tall as its code up to half the screen, then it scrolls, so what's below it stays near. */
	.code-field {
		display: flex;
		flex-direction: column;
		inline-size: 100%;
		max-block-size: 50vh;
	}
	.code-field__screen {
		display: flex;
		block-size: 100%;
		padding: var(--sf-spacing_page);
	}
	.code-field__frame {
		display: flex;
		inline-size: 100%;
		min-block-size: 0;
	}
	.code-field__code {
		display: flex;
		flex: 1;
		min-inline-size: 0;
	}
	/* As tall as the field lets it be, the code block in it passing its height to its scroll area. */
	.code-field__typed,
	.code-field__typed pre {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-block-size: 0;
		min-inline-size: 0;
	}
	.code-field__typed pre > * {
		flex: 1;
		min-block-size: 0;
	}
	.code-field__actions {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
	}
}

/* Its frame shows it has focus. */
.code-field__typed:focus {
	outline: none;
}
/* The frame's is behind it, the same: the code's own would cover the line a problem draws inside
   the frame. */
.code-field__typed pre {
	background: none;
}
</style>
