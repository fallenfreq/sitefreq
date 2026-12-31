import { type ComponentPublicInstance, nextTick, ref, type Ref } from 'vue'

/** A setting's form (SettingForm), open or not. Closed with focus in it, which goes with it, focus moves
 * to `opener`, the control shown in its place; focus that's elsewhere by then stays there. */
export function useSettingForm(opener: Readonly<Ref<ComponentPublicInstance | null>>) {
	const isOpen = ref(false)
	async function close(hadFocus: boolean) {
		isOpen.value = false
		if (!hadFocus) return
		await nextTick()
		const control: unknown = opener.value?.$el
		if (control instanceof HTMLElement) control.focus()
	}
	return { isOpen, open: () => (isOpen.value = true), close }
}
