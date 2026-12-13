import { editorComponents, type ComponentData } from '#/config/editor/editorComponents'
import { inject, type InjectionKey } from 'vue'

/** The components a site's pages can hold: the platform's, then the site's in its order. Each
 * keeps its ID (its name in saved JSON) and tag (its tag in saved HTML), so a repeat is refused,
 * never taken as a replacement. A tag holds a hyphen, as HTML's own custom tags must: no tag of
 * HTML's has one, so a component's is never read back as a built-in block (`div`, `table`). */
export function joinPageComponents(
	siteComponents: readonly ComponentData[] = [],
): readonly ComponentData[] {
	const joined = [...Object.values(editorComponents), ...siteComponents]
	const byId = new Map<string, ComponentData>()
	const byTag = new Map<string, ComponentData>()
	for (const component of joined) {
		const { uuid, alias } = component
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
