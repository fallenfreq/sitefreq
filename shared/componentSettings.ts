// The settings of a component on a page: its props that are plain data, each with what it takes. The build
// reads them from the component's TypeScript types and keeps them on the component
// (client/build/componentSettings/), under this name, where the editor and a page's drawing find them.
import type { WholeSchema } from './dataSchema.ts'

export const KEPT_AS = '__pageSettings'

export interface ComponentSetting {
	takes: WholeSchema
	isRequired: boolean
}

export interface ComponentSettings {
	/** Each setting, by its prop's name. */
	settings: Readonly<Record<string, ComponentSetting>>
	/** The required props that aren't plain data, each with why, so a page can't give them. */
	cannotBeGiven: Readonly<Record<string, string>>
}

/** A block's own attributes, which every block takes, so never its component's settings. */
export const BLOCKS_OWN: ReadonlySet<string> = new Set(['id', 'class', 'style'])
