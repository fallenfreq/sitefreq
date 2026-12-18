import { type Db } from '../db.js'
import { classVocabulary } from '../schemas/theme.js'
import { ValidationError } from './errors.js'
import { CLASS_KINDS, type ClassKind } from './types.js'

// The class vocabulary: the sf- and sl- classes a theme's rules may name, each with its kind and
// order number. The seed writes it from the design system's list.

const CLASS_NAME_RE = /^(sf|sl)(-[a-z][a-z0-9_-]*)?$/
// A state's pseudo-class: strict, only :pseudo-class or ::pseudo-element
const VOCAB_PSEUDO_RE = /^::?[a-z][a-z-]*$/

function assertValidClassName(name: string): void {
	if (!CLASS_NAME_RE.test(name))
		throw new ValidationError(`Class name must match ${CLASS_NAME_RE} — got "${name}"`)
}

function assertValidClassKind(kind: string): asserts kind is ClassKind {
	if (!CLASS_KINDS.some((k) => k === kind))
		throw new ValidationError(
			`Class kind must be one of ${CLASS_KINDS.join(', ')} — got "${kind}"`,
		)
}

function assertValidPseudo(value: string | null | undefined): void {
	if (value == null) return
	if (!VOCAB_PSEUDO_RE.test(value))
		throw new ValidationError(
			`Pseudo must start with ':' and use lowercase letters — got "${value}"`,
		)
}

export interface AddVocabularyEntryInput {
	name: string
	kind: ClassKind
	// Checked here with the entry; the lists write it (`seedDesignLists`).
	pseudo?: string | null
	cascadeOrder?: number
}

export async function addVocabularyEntry(db: Db, input: AddVocabularyEntryInput): Promise<void> {
	assertValidClassName(input.name)
	assertValidClassKind(input.kind)
	assertValidPseudo(input.pseudo ?? null)
	if (input.kind !== 'state' && input.pseudo)
		throw new ValidationError(
			`Only state classes carry a pseudo — got "${input.pseudo}" on a ${input.kind}`,
		)
	const cascadeOrder = input.cascadeOrder ?? 0
	if (!Number.isInteger(cascadeOrder))
		throw new ValidationError(`cascadeOrder must be an integer — got ${cascadeOrder}`)

	await db
		.insert(classVocabulary)
		.values({
			name: input.name,
			kind: input.kind,
			cascadeOrder,
			updatedAt: new Date(),
		})
		.onConflictDoUpdate({
			target: classVocabulary.name,
			set: {
				kind: input.kind,
				cascadeOrder,
				updatedAt: new Date(),
			},
		})
}
