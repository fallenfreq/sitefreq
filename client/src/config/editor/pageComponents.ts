import { keptOn } from '#/componentSettings/keptSettings'
import { editorComponents, type ComponentData } from '#/config/editor/editorComponents'
import { inject, type InjectionKey } from 'vue'

// A UUID as RFC 9562 writes one: lowercase hex in 8-4-4-4-12, with its version (1 to 8) and its
// variant (8, 9, a or b) in their places.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

/** The components a site's pages can hold: the platform's, then the site's in its order. Each
 * keeps its ID (its name in saved JSON) and tag (its tag in saved HTML), so a repeat is refused,
 * never taken as a replacement. An ID is a UUID: TipTap's own block and mark names never are, so
 * a component never takes one's place (`image`). A tag holds a hyphen, as HTML's own custom tags must: no tag of
 * HTML's has one, so a component's is never read back as a built-in block (`div`, `table`). It has the
 * settings the build read from its `.vue` file, and needs nothing a page can't give it. */
export function joinPageComponents(
	siteComponents: readonly ComponentData[] = [],
): readonly ComponentData[] {
	const joined = [...Object.values(editorComponents), ...siteComponents]
	const byId = new Map<string, ComponentData>()
	const byTag = new Map<string, ComponentData>()
	for (const component of joined) {
		const { uuid, alias } = component
		if (!UUID.test(uuid))
			throw new Error(
				`The page component <${alias}> needs a UUID as its ID (${crypto.randomUUID()}, say), not "${uuid}", so it never takes the place of one of the editor's own blocks`,
			)
		if (!alias.includes('-'))
			throw new Error(
				`The page component <${alias}> needs a hyphen in its tag (<site-${alias}>), as HTML's own custom tags do, so the editor never reads it as a built-in block`,
			)
		const sameId = byId.get(uuid)
		if (sameId)
			throw new Error(
				`The page components <${sameId.alias}> and <${alias}> have the same ID, ${uuid}`,
			)
		const sameTag = byTag.get(alias)
		if (sameTag)
			throw new Error(
				`Two page components use the tag <${alias}>: IDs ${sameTag.uuid} and ${uuid}`,
			)
		const kept = keptOn(component.component)
		if (!kept)
			throw new Error(
				`The page component <${alias}> isn't one the site's build made from a .vue file, which its settings are read from`,
			)
		const [cannot] = Object.entries(kept.cannotBeGiven)
		if (cannot)
			throw new Error(
				`The page component <${alias}> needs ${cannot[0]}, which a page can't give it: ${cannot[1]}. Make it optional, or give its value in a component of your own`,
			)
		byId.set(uuid, component)
		byTag.set(alias, component)
	}
	return joined
}

/** The app's one list, made at startup. */
export const pageComponentsKey: InjectionKey<readonly ComponentData[]> = Symbol('pageComponents')

/** The app's list, in a component's setup. */
export function usePageComponents(): readonly ComponentData[] {
	const components = inject(pageComponentsKey)
	if (!components) throw new Error('The app was started without its page components')
	return components
}
