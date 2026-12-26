// The rules the editor runs, every one that can break on a page (docs/editor.md, "The editor"),
// on the page as the rules read it. Loaded on its own once the editor is open (pageWarnings.ts):
// with the page reader, CSSTree and the rules' descriptions, 71 KB gzipped.
import { readPage, type Wears } from '#/editor/readPage'
import { check, type CssRule, type ElementRule } from '@sitefreq/design-system/validator'
import { maxHideShowRun } from '@sitefreq/design-system/validator/rules/maxHideShowRun'
import { noBleedingCenter } from '@sitefreq/design-system/validator/rules/noBleedingCenter'
import { noCollapseStraightInColumns } from '@sitefreq/design-system/validator/rules/noCollapseStraightInColumns'
import { noContainerUnits } from '@sitefreq/design-system/validator/rules/noContainerUnits'
import { noContentSizedBox } from '@sitefreq/design-system/validator/rules/noContentSizedBox'
import { noDuplicateId } from '@sitefreq/design-system/validator/rules/noDuplicateId'
import { noOverflowHidden } from '@sitefreq/design-system/validator/rules/noOverflowHidden'
import { noOverInComponent } from '@sitefreq/design-system/validator/rules/noOverInComponent'
import { noOverWithPlacement } from '@sitefreq/design-system/validator/rules/noOverWithPlacement'
import { noWidthContainer } from '@sitefreq/design-system/validator/rules/noWidthContainer'
import { oneArrangementPerBox } from '@sitefreq/design-system/validator/rules/oneArrangementPerBox'
import { preferCenterAroundVideo } from '@sitefreq/design-system/validator/rules/preferCenterAroundVideo'
import { preferOverlayOnOver } from '@sitefreq/design-system/validator/rules/preferOverlayOnOver'
import { preferThemeColor } from '@sitefreq/design-system/validator/rules/preferThemeColor'
import { preferThemeRadius } from '@sitefreq/design-system/validator/rules/preferThemeRadius'
import { preferThemeText } from '@sitefreq/design-system/validator/rules/preferThemeText'
import { requireChannelFallback } from '@sitefreq/design-system/validator/rules/requireChannelFallback'
import { requireIconName } from '@sitefreq/design-system/validator/rules/requireIconName'
import { requirePictureSize } from '@sitefreq/design-system/validator/rules/requirePictureSize'
import { validHeadingClass } from '@sitefreq/design-system/validator/rules/validHeadingClass'
import type { Node as PMNode } from '@tiptap/pm/model'

const elementRules: readonly ElementRule[] = [
	noDuplicateId,
	oneArrangementPerBox,
	noBleedingCenter,
	noCollapseStraightInColumns,
	noOverWithPlacement,
	noOverInComponent,
	requirePictureSize,
	requireIconName,
	validHeadingClass,
	preferCenterAroundVideo,
	preferOverlayOnOver,
	maxHideShowRun,
]
const boxRules: readonly CssRule[] = [noOverflowHidden, noContentSizedBox]
const styleRules: readonly CssRule[] = [
	noContainerUnits,
	requireChannelFallback,
	noWidthContainer,
	preferThemeColor,
	preferThemeRadius,
	preferThemeText,
]

/** A rule broken on the page: as the core gives it, with the blocks it names in place of nodes. */
export interface PageWarning {
	rule: string
	type: 'problem' | 'suggestion'
	message: string
	/** The positions of the blocks it names, at least one. */
	blocks: readonly number[]
}

/** What the rules find on the page, each block wearing what `wears` says it always wears. */
export function checkPage(doc: PMNode, wears: Wears): PageWarning[] {
	const { elements, blockOf, styles } = readPage(doc, wears)
	const onElements = check(elements, elementRules).map(({ nodes, ...found }) => ({
		...found,
		blocks: nodes.flatMap((node) => blockOf.get(node) ?? []),
	}))
	// A block's own style names only its block. The box rules run on a box that holds blocks.
	const onStyles = styles.flatMap(({ block, css, holdsBlocks }) =>
		check(css, holdsBlocks ? [...styleRules, ...boxRules] : styleRules).map(
			({ nodes: _, ...found }) => ({ ...found, blocks: [block] }),
		),
	)
	return [...onElements, ...onStyles]
}
