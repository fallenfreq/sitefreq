import type { z } from 'zod'

// A name people read, on top of its text's own length: not empty, one line, and no space at either
// end. A theme's name and a part's label, by the file's schema and again by the server. One that
// breaks it is refused, not trimmed as a page's name is (`nameRule`): that's typed into a form,
// while a theme's release is what its author published, and is never changed.
//
// Any other character is allowed, so a name may be in any language. The pattern is in the
// published schema too, which reads it as Unicode.
const ONE_LINE = /^(?!\s)(?!.*\s$)[^\p{Cc}\p{Zl}\p{Zp}]*$/u

export const shownName = (text: z.ZodString) =>
	text.min(1).regex(ONE_LINE, 'A name is one line, with no space at either end')
