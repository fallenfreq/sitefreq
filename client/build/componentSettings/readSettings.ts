// A component's settings (@sitefreq/shared/componentSettings), read from its Vue file by Vue's own tool,
// vue-component-meta, which reads its props as TypeScript has them, however they're declared.
import {
	BLOCKS_OWN,
	type ComponentSetting,
	type ComponentSettings,
} from '@sitefreq/shared/componentSettings'
import type { DataSchema } from '@sitefreq/shared/dataSchema'
import { readFileSync } from 'node:fs'
import { createChecker, type ComponentMetaChecker } from 'vue-component-meta'
import { dataSchemaOf, NotData, NotFound } from './dataSchema.ts'

const takesBoolean = (takes: DataSchema): boolean =>
	'anyOf' in takes ? takes.anyOf.some(takesBoolean) : 'type' in takes && takes.type === 'boolean'

interface SettingsReader {
	/** A component's settings, and the files other than its own that their types are in. */
	read: (file: string) => ComponentSettings & { from: ReadonlySet<string> }
	/** Takes a file as it is now. */
	readAgain: (file: string) => void
	/** Whether a type it was asked for wasn't found: TypeScript never looks for its file again. */
	hasMissed: () => boolean
}

function settingsReader(tsconfig: string): SettingsReader {
	const vue: ComponentMetaChecker = createChecker(tsconfig, { schema: false })
	const readAgain = (file: string) => vue.updateFile(file, readFileSync(file, 'utf8'))
	let missed = false
	return {
		readAgain,
		hasMissed: () => missed,
		read(file) {
			// One the project's settings don't reach, such as a component of a library's.
			if (!vue.getProgram()?.getSourceFile(file)) readAgain(file)
			const { props } = vue.getComponentMeta(file)
			const checker = vue.getProgram()?.getTypeChecker()
			if (!checker) throw new Error(`TypeScript couldn't read ${tsconfig}`)
			const settings: Record<string, ComponentSetting> = {}
			const cannotBeGiven: Record<string, string> = {}
			const from = new Set<string>()
			for (const prop of props) {
				const { name, global, required } = prop
				if (global || BLOCKS_OWN.has(name)) continue
				try {
					const type = prop.getTypeObject()
					const takes = dataSchemaOf(type, prop, checker, (source) => from.add(source))
					// Whether its component has nothing of its own for it: Vue has false for one that takes it.
					const isRequired =
						required && prop.default === undefined && !takesBoolean(takes)
					settings[name] = { takes, isRequired }
				} catch (error) {
					if (!(error instanceof NotData))
						throw new Error(`${file}: its prop ${name} can't be read`, { cause: error })
					missed ||= error instanceof NotFound
					if (required && prop.default === undefined) cannotBeGiven[name] = error.message
				}
			}
			from.delete(file)
			return { settings, cannotBeGiven, from }
		},
	}
}

// Starting one reads the whole project, about a second, so a build's parts share it.
const readers = new Map<string, SettingsReader>()

/** What reads the components of the project with these TypeScript settings. */
export function settingsReaderOf(tsconfig: string): SettingsReader {
	const reader = readers.get(tsconfig) ?? settingsReader(tsconfig)
	readers.set(tsconfig, reader)
	return reader
}

/** Told of a file that changed, or is gone, so what's read next is as it is now. */
export function fileChanged(tsconfig: string, file: string, isGone: boolean): void {
	const reader = readers.get(tsconfig)
	if (isGone || reader?.hasMissed()) readers.delete(tsconfig)
	else reader?.readAgain(file)
}
