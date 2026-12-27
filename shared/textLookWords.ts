// What each text style is called to the author: in the validator's messages and the Font tool's
// sections.

import type { LookSetting } from '@sitefreq/design-system/textLooks'

export const TEXT_LOOK_WORDS = {
	color: 'colour',
	alpha: 'colour step',
	fontFamily: 'font',
	fontSize: 'font size',
	lineHeight: 'line height',
	letterSpacing: 'letter spacing',
} as const satisfies Record<LookSetting, string>
