// Every rule, for whatever runs them all (the docs' lists and checks). Kept to the rules folder
// both ways by validator/test/rules.test.mjs.
import type { ValidatorRuleName } from '@sitefreq/design-system/validatorRules'
import { maxHideShowRun } from './rules/maxHideShowRun.ts'
import { noBleedingCenter } from './rules/noBleedingCenter.ts'
import { noCollapseStraightInColumns } from './rules/noCollapseStraightInColumns.ts'
import { noContainerUnits } from './rules/noContainerUnits.ts'
import { noContentSizedBox } from './rules/noContentSizedBox.ts'
import { noDuplicateId } from './rules/noDuplicateId.ts'
import { noOverflowHidden } from './rules/noOverflowHidden.ts'
import { noOverInComponent } from './rules/noOverInComponent.ts'
import { noOverWithPlacement } from './rules/noOverWithPlacement.ts'
import { noWidthContainer } from './rules/noWidthContainer.ts'
import { oneArrangementPerBox } from './rules/oneArrangementPerBox.ts'
import { preferCenterAroundVideo } from './rules/preferCenterAroundVideo.ts'
import { preferOverlayOnOver } from './rules/preferOverlayOnOver.ts'
import { preferPinnedRow } from './rules/preferPinnedRow.ts'
import { preferPlainBoxAroundPinnedLayout } from './rules/preferPlainBoxAroundPinnedLayout.ts'
import { preferTableForPinnedHeadings } from './rules/preferTableForPinnedHeadings.ts'
import { preferThemeColor } from './rules/preferThemeColor.ts'
import { preferThemeRadius } from './rules/preferThemeRadius.ts'
import { preferThemeText } from './rules/preferThemeText.ts'
import { requireChannelFallback } from './rules/requireChannelFallback.ts'
import { requireIconName } from './rules/requireIconName.ts'
import { requirePictureDescription } from './rules/requirePictureDescription.ts'
import { requirePictureSize } from './rules/requirePictureSize.ts'
import { validHeadingClass } from './rules/validHeadingClass.ts'

export const RULES = [
	maxHideShowRun,
	noBleedingCenter,
	noCollapseStraightInColumns,
	noContainerUnits,
	noContentSizedBox,
	noDuplicateId,
	noOverflowHidden,
	noOverInComponent,
	noOverWithPlacement,
	noWidthContainer,
	oneArrangementPerBox,
	preferCenterAroundVideo,
	preferOverlayOnOver,
	preferPinnedRow,
	preferPlainBoxAroundPinnedLayout,
	preferTableForPinnedHeadings,
	preferThemeColor,
	preferThemeRadius,
	preferThemeText,
	requireChannelFallback,
	requireIconName,
	requirePictureDescription,
	requirePictureSize,
	validHeadingClass,
] as const

// Every rule the spec lists is built, as each rule built takes its name from the spec's: the type
// check fails, naming the rule, when one is missing.
type Missing = Exclude<ValidatorRuleName, (typeof RULES)[number]['name']>
const everyRuleBuilt: [Missing] extends [never] ? true : Missing = true
void everyRuleBuilt
