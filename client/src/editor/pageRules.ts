// The rules the editor runs, every one that can break on a page (docs/editor.md, "The editor"),
// on the page as the rules read it. Loaded on its own once the editor is open (pageWarnings.ts):
// with the page reader, CSSTree and the rules' descriptions, 71 KB gzipped.
import { readPage, type Wears } from '@/editor/readPage'
import { check, type CssRule, type ElementRule } from '@sitefreq/validator/core'
import { maxHideShowRun } from '@sitefreq/validator/rules/maxHideShowRun'
import { noBleedingCenter } from '@sitefreq/validator/rules/noBleedingCenter'
import { noCollapseStraightInColumns } from '@sitefreq/validator/rules/noCollapseStraightInColumns'
import { noContainerUnits } from '@sitefreq/validator/rules/noContainerUnits'
import { noContentSizedBox } from '@sitefreq/validator/rules/noContentSizedBox'
import { noDuplicateId } from '@sitefreq/validator/rules/noDuplicateId'
import { noOverflowHidden } from '@sitefreq/validator/rules/noOverflowHidden'
import { noOverInComponent } from '@sitefreq/validator/rules/noOverInComponent'
import { noOverWithPlacement } from '@sitefreq/validator/rules/noOverWithPlacement'
import { noWidthContainer } from '@sitefreq/validator/rules/noWidthContainer'
import { oneArrangementPerBox } from '@sitefreq/validator/rules/oneArrangementPerBox'
import { preferCenterAroundVideo } from '@sitefreq/validator/rules/preferCenterAroundVideo'
import { preferOverlayOnOver } from '@sitefreq/validator/rules/preferOverlayOnOver'
import { preferThemeColor } from '@sitefreq/validator/rules/preferThemeColor'
import { preferThemeRadius } from '@sitefreq/validator/rules/preferThemeRadius'
import { preferThemeText } from '@sitefreq/validator/rules/preferThemeText'
import { requireChannelFallback } from '@sitefreq/validator/rules/requireChannelFallback'
import { requirePictureSize } from '@sitefreq/validator/rules/requirePictureSize'
import { validHeadingClass } from '@sitefreq/validator/rules/validHeadingClass'
import type { Node as PMNode } from '@tiptap/pm/model'

const elementRules: readonly ElementRule[] = [
	noDuplicateId,
	oneArrangementPerBox,
	noBleedingCenter,
	noCollapseStraightInColumns,
	noOverWithPlacement,
	noOverInComponent,
	requirePictureSize,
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
