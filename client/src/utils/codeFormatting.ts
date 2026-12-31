import prettierPluginBabel from 'prettier/plugins/babel'
import prettierPluginEstree from 'prettier/plugins/estree'
import prettierPluginHtml from 'prettier/plugins/html'
import prettier from 'prettier/standalone'

const prettierOptions = {
	html: {
		parser: 'html',
		plugins: [prettierPluginHtml],
	},
	javascript: {
		parser: 'babel',
		plugins: [prettierPluginBabel, prettierPluginEstree, prettierPluginHtml],
	},
}

function isPrettierLanguage(lang: any): lang is keyof typeof prettierOptions {
	return lang in prettierOptions
}

const optionsFor = (language: keyof typeof prettierOptions) => ({
	...prettierOptions[language],
	printWidth: 99999999,
})

const prettifyCode = (code: string, language: keyof typeof prettierOptions) =>
	prettier.format(code, optionsFor(language))

/** The code formatted, and where a cursor that was at `cursorOffset` in it is now. */
const prettifyAroundCursor = (
	code: string,
	language: keyof typeof prettierOptions,
	cursorOffset: number,
) => prettier.formatWithCursor(code, { ...optionsFor(language), cursorOffset })

/** Why code couldn't be formatted, in words. */
const whyNotFormatted = (error: unknown) => {
	if (!(error instanceof Error)) return "The code couldn't be formatted."
	// Prettier says what's wrong, sometimes more about it, and where as (line:column), then draws the
	// code on the lines after.
	const [said = ''] = error.message.split('\n')
	const line = /\((\d+):\d+\)$/.exec(said)?.[1]
	const [wrong] = said.replace(/ \(\d+:\d+\)$/, '').split('. ')
	return `Formatting error${line ? ` on line ${line}` : ''}: ${wrong}`
}

export { isPrettierLanguage, prettifyAroundCursor, prettifyCode, whyNotFormatted }
