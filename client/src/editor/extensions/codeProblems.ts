import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view'
import { Extension } from '@tiptap/vue-3'

/** Something wrong in code: where, by offset in it, and what, in words. */
export interface CodeProblem {
	from: number
	to: number
	message: string
}

const TYPING_STOPS = 500 // ms, so a word half typed isn't marked
/** Where a code box's code starts in its document: after its code block's opening. */
export const CODE_START = 1

// A place that can be seen: something missing is at a place of no width, or on a line's end, so it's
// shown on the last character before it, or else on the first after.
const shownPlace = (code: string, { from, to }: CodeProblem): { from: number; to: number } => {
	if (/\S/.test(code.slice(from, to))) return { from, to }
	const before = code.slice(0, from).trimEnd().length
	if (before > 0) return { from: before - 1, to: before }
	const after = code.length - code.trimStart().length
	return { from: after, to: Math.min(after + 1, code.length) }
}

/** Marks what's wrong in a code box's code once typing stops, each with its words. */
export const codeProblems = (problemsIn: (code: string) => readonly CodeProblem[]) =>
	Extension.create({
		name: 'codeProblems',

		addProseMirrorPlugins() {
			const marked = ({ state: { doc } }: Pick<EditorView, 'state'>) => {
				const code = doc.textContent
				return DecorationSet.create(
					doc,
					problemsIn(code).map((problem) => {
						const { from, to } = shownPlace(code, problem)
						return Decoration.inline(from + CODE_START, to + CODE_START, {
							class: 'code-problem',
							title: problem.message,
						})
					}),
				)
			}
			const plugin: Plugin<DecorationSet> = new Plugin<DecorationSet>({
				state: {
					init: () => DecorationSet.empty,
					// Until typing stops, a mark stays with the words it's on.
					apply: (tr, marks) =>
						(tr.getMeta(plugin) as DecorationSet | undefined)
						?? marks.map(tr.mapping, tr.doc),
				},
				props: { decorations: (state) => plugin.getState(state) },
				view: (view) => {
					let stopped: ReturnType<typeof setTimeout> | undefined
					const check = () => {
						clearTimeout(stopped)
						stopped = setTimeout(
							() => view.dispatch(view.state.tr.setMeta(plugin, marked(view))),
							TYPING_STOPS,
						)
					}
					check()
					return {
						update: (_, before) => {
							if (!before.doc.eq(view.state.doc)) check()
						},
						destroy: () => clearTimeout(stopped),
					}
				},
			})
			return [plugin]
		},
	})
