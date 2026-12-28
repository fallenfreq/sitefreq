// What a published stylesheet says about themes. Its build works it out once, writes it into the
// stylesheet (generateCss.ts) and returns it, to be stored beside the stylesheet, so what a page
// reads from either can't disagree.
import { z } from 'zod'
import { CLASS_AND_PART_NAME } from './classAndPartName.js'

const themeClass = z.string().regex(CLASS_AND_PART_NAME)

/** The themes that are on, the light one and the dark one, by their classes. */
export const publishedThemes = z
	.object({
		/** The main theme first. */
		on: z.array(themeClass).min(1),
		/** The main theme when the site chose none. */
		light: themeClass,
		/** None on a site with no dark mode. */
		dark: themeClass.optional(),
	})
	.refine(
		({ on, light, dark }) => on.includes(light) && (dark === undefined || on.includes(dark)),
		{
			error: 'The light and the dark theme are among the themes that are on',
		},
	)

export type PublishedThemes = z.infer<typeof publishedThemes>
