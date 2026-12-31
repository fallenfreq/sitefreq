// The SF system's classes: each one's kind and meaning, whichever root theme is underneath. A
// platform's database keeps a copy of their names, and the design system's pages make their class
// lists from it (`pnpm docs:lists`).

// A kind decides a class's cascade layer, and where it goes among the classes of a selector.
export const CLASS_KINDS = ['bundle', 'variant', 'context', 'state', 'layout', 'element'] as const
export type ClassKind = (typeof CLASS_KINDS)[number]

interface VocabularyEntry {
	name: string
	// What the class is for: one sentence of intent, never a look or how the CSS does it. How to
	// wear it is a rule on its page, not part of its meaning. Plain text, no Markdown, as the
	// pages show it in a text block.
	description: string
	examples?: readonly string[]
	// A state's own pseudo-class, which its rules also apply under.
	pseudo?: string
	// Tie-break within a layer: higher wins over classes of equal specificity. Default 0.
	cascadeOrder?: number
	// On its way out: it still works, until a later release removes it
	// (docs/design-system/changing-the-vocabulary.md, "Removing or changing a name").
	deprecated?: true
}

interface ElementMarker extends VocabularyEntry {
	kind: 'element'
	// Whether its box can hold blocks, as its meaning says: where it can't, a theme may arrange and
	// size the box's own content (docs/design-system/themes/README.md, "What a theme may write").
	// `asItsElement` for `sf`, which names no thing of its own.
	holdsBlocks: boolean | 'asItsElement'
}

interface OtherClass extends VocabularyEntry {
	kind: Exclude<ClassKind, 'element'>
}

export type VocabularyClass = ElementMarker | OtherClass

// A modifier must win ties against the classes it modifies, whatever their names.
const MODIFIER_ORDER = 10
// A link drawn as a button: above `sf`, which the link wears too, and below the markers that refine
// it (`sf-chip`, `sf-menu-item`), which a link may wear beside it.
const LINK_BUTTON_ORDER = 5
// A box both wrong and needing a look shows that it's wrong.
const ERROR_ORDER = 1

export const VOCABULARY: readonly VocabularyClass[] = [
	// Bundles
	{
		name: 'sf-depth-0',
		kind: 'bundle',
		description: 'Level with the page: the page itself, or a box lying flat on it',
	},
	{
		name: 'sf-depth-1',
		kind: 'bundle',
		description: 'One level above the page',
		examples: ['a card', 'a panel', 'a bar'],
	},
	{
		name: 'sf-depth-2',
		kind: 'bundle',
		description: "Above what's at level 1",
		examples: ['a drop-down menu', 'a popover'],
	},
	{
		name: 'sf-depth-3',
		kind: 'bundle',
		description: 'Above everything else',
		examples: ['a modal'],
	},
	{
		name: 'sf-heading-1',
		kind: 'bundle',
		description: 'The most prominent heading, whatever its place in the outline (h1–h6)',
		examples: ["a page's title"],
	},
	{
		name: 'sf-heading-2',
		kind: 'bundle',
		description: 'A heading one step less prominent',
		examples: ["a section's title"],
	},
	{
		name: 'sf-heading-3',
		kind: 'bundle',
		description: 'A heading two steps less prominent',
		examples: ['a title within a section'],
	},
	{
		name: 'sf-loudness-1',
		kind: 'bundle',
		description: 'Asks for the least attention, whatever is around it',
		examples: ['a footnote', 'a secondary link'],
	},
	{
		name: 'sf-loudness-2',
		kind: 'bundle',
		description: 'Asks for a moderate amount of attention',
	},
	{
		name: 'sf-loudness-3',
		kind: 'bundle',
		description: 'Asks for the most attention',
		examples: ["a screen's main action"],
	},
	{
		name: 'sf-size-2xs',
		kind: 'bundle',
		cascadeOrder: MODIFIER_ORDER,
		description: 'The tightest size',
		examples: ['a breadcrumb', 'a dense chip'],
	},
	{
		name: 'sf-size-xs',
		kind: 'bundle',
		cascadeOrder: MODIFIER_ORDER,
		description: 'Compact',
		examples: ['an icon button', 'a small tag'],
	},
	{
		name: 'sf-size-sm',
		kind: 'bundle',
		cascadeOrder: MODIFIER_ORDER,
		description: 'Small',
		examples: ['a small button'],
	},
	{ name: 'sf-size-md', kind: 'bundle', cascadeOrder: MODIFIER_ORDER, description: 'Standard' },
	{
		name: 'sf-size-lg',
		kind: 'bundle',
		cascadeOrder: MODIFIER_ORDER,
		description: 'Large',
		examples: ['a featured tile'],
	},
	{
		name: 'sf-size-xl',
		kind: 'bundle',
		cascadeOrder: MODIFIER_ORDER,
		description: 'The largest',
		examples: ['a hero section'],
	},

	// Element markers
	{
		name: 'sf',
		kind: 'element',
		holdsBlocks: 'asItsElement',
		description: "Gives an HTML element the theme's look for that element",
		examples: ['<button class="sf">'],
	},
	{
		name: 'sf-chip',
		kind: 'element',
		holdsBlocks: false,
		cascadeOrder: MODIFIER_ORDER,
		description: 'A small item standing for something a person entered, picked or can act on',
		examples: ['an entered email address', 'a filter', 'a suggestion'],
	},
	{
		name: 'sf-menu-item',
		kind: 'element',
		holdsBlocks: false,
		cascadeOrder: MODIFIER_ORDER,
		description: 'A row in a menu',
		examples: ['a command', 'a link', "a group's heading", 'a setting', 'a suggested option'],
	},
	{
		name: 'sf-button',
		kind: 'element',
		holdsBlocks: false,
		cascadeOrder: LINK_BUTTON_ORDER,
		description: 'A link drawn as a button',
		examples: ['a call to action', 'a link in the nav bar'],
	},
	{
		name: 'sf-switch',
		kind: 'element',
		holdsBlocks: false,
		cascadeOrder: MODIFIER_ORDER,
		description: 'A control that turns one thing on or off',
		examples: ['dark mode'],
	},
	{
		name: 'sf-thumb',
		kind: 'element',
		holdsBlocks: false,
		description: 'The part of a track that moves to show its value',
		examples: ["a switch's knob", "a slider's handle"],
	},
	{
		name: 'sf-track',
		kind: 'element',
		holdsBlocks: false,
		description: 'A line a value is shown along, holding its filled part',
		examples: ["an upload's progress", 'storage used'],
	},
	{
		name: 'sf-toast',
		kind: 'element',
		holdsBlocks: false,
		description: 'A short message that appears over the page by itself and goes by itself',
		examples: ['"Saved"', '"Couldn\'t connect"'],
	},
	{
		name: 'sf-icon',
		kind: 'element',
		holdsBlocks: false,
		description: 'Its content is one icon or picture, with no text',
		examples: ["a close button's cross"],
	},
	{
		name: 'sf-single-line',
		kind: 'element',
		holdsBlocks: false,
		description: 'Its content is one line of text',
		examples: ["a chip's or a button's label"],
	},
	{
		name: 'sf-text-block',
		kind: 'element',
		holdsBlocks: false,
		description: "A <span> or <div> holding running text, which its element doesn't say",
		examples: ["a tooltip's words"],
	},
	{
		name: 'sf-code-block',
		kind: 'element',
		holdsBlocks: false,
		description: "Holds a block of code, which its element doesn't say",
		examples: ["a code editor's box"],
	},
	{
		name: 'sf-cell',
		kind: 'element',
		holdsBlocks: true,
		description: "A cell of a table or grid, which its element doesn't say",
		examples: ["a code editor's line numbers", "a grid's row labels"],
	},
	{
		name: 'sf-drag-handle',
		kind: 'element',
		holdsBlocks: false,
		description: 'The part a person grabs to drag its item',
	},
	{
		name: 'sf-swatch',
		kind: 'element',
		holdsBlocks: false,
		description: 'A sample of a colour',
		examples: ['a colour to pick', 'a preview'],
	},
	{
		name: 'sf-tag',
		kind: 'element',
		holdsBlocks: false,
		description: 'A short label, for reading only, naming a category the item belongs to',
		examples: ['"Recipe"', '"Draft guide"'],
	},
	{
		name: 'sf-status',
		kind: 'element',
		holdsBlocks: false,
		description: 'A short label, for reading only, saying what state something is in',
		examples: ['verified', 'draft', 'failed'],
	},
	{
		name: 'sf-counter',
		kind: 'element',
		holdsBlocks: false,
		description: 'A short label, for reading only, holding a count',
		examples: ['3 unread', '+2 more'],
	},
	{
		name: 'sf-badge',
		kind: 'element',
		holdsBlocks: false,
		description:
			"A mark with nothing in it, saying there's something to look at; a count is a counter",
		examples: ['a new message', 'an update waiting'],
	},
	{
		name: 'sf-avatar',
		kind: 'element',
		holdsBlocks: false,
		description: 'Stands for a person or thing by their initials, photo or icon',
	},
	{
		name: 'sf-field',
		kind: 'element',
		holdsBlocks: false,
		description: 'A control a person types in or picks from a list in',
		examples: ['a text box', 'a drop-down list', 'a text area', 'a code editor'],
	},
	{
		name: 'sf-scrim',
		kind: 'element',
		holdsBlocks: false,
		description: "Covers the page behind a modal, which can't be used while the modal is open",
	},
	{
		name: 'sf-content-frame',
		kind: 'element',
		holdsBlocks: false,
		description:
			'A frame round something a person works in that takes focus inside itself; the frame stands for it, focus included',
		examples: ['an editor with a toolbar of its own', 'an embedded page'],
	},

	// Variants
	{
		name: 'sf-variant-featured',
		kind: 'variant',
		description: 'Picked out and promoted above the rest',
		examples: ['a featured product', 'a recommended plan'],
	},
	{
		name: 'sf-variant-primary',
		kind: 'variant',
		description:
			"The brand's role: it stands for the brand or the main thing to do; it doesn't claim promotion (that's featured)",
		examples: ['a main action', 'a sign-up link'],
	},
	{
		name: 'sf-variant-danger',
		kind: 'variant',
		description: 'Destroys something, or reports a failure',
		examples: ['delete', 'an error message'],
	},
	{
		name: 'sf-variant-warning',
		kind: 'variant',
		description: 'Needs care, but nothing is destroyed or has failed',
		examples: ['a message about unsaved changes'],
	},
	{
		name: 'sf-variant-success',
		kind: 'variant',
		description: 'A good outcome',
		examples: ['a confirmation', 'a finished task'],
	},
	{
		name: 'sf-variant-info',
		kind: 'variant',
		description: 'Something to know that is neither good nor bad news',
		examples: ['a hint', 'a tip'],
	},
	{
		name: 'sf-variant-alt-1',
		kind: 'variant',
		description: 'Told apart from a sibling, without ranking above it or carrying a role',
		examples: ['alternate rows', 'alternating cards'],
	},

	// States
	{
		name: 'sf-on-hover',
		kind: 'state',
		pseudo: ':hover',
		description: 'The pointer is over it',
	},
	{
		name: 'sf-on-focus-within',
		kind: 'state',
		pseudo: ':focus-within',
		description: 'Something inside it has focus, from a click or the keyboard',
	},
	{
		name: 'sf-on-active',
		kind: 'state',
		pseudo: ':active',
		// Pressing happens while hovering: the press must win the tie.
		cascadeOrder: MODIFIER_ORDER,
		description: "It's being pressed",
	},
	{
		name: 'sf-on-disabled',
		kind: 'state',
		pseudo: ':disabled',
		description: 'The browser has disabled it',
		examples: ['a button with the disabled attribute'],
	},
	{
		name: 'sf-on-selected',
		kind: 'state',
		description:
			"The option a setting is set to, out of several; not things gathered to act on (that's targeted)",
		examples: ['a colour swatch', 'a font size', 'the open tab'],
	},
	{
		name: 'sf-on-targeted',
		kind: 'state',
		description:
			'Picked out as a whole for the next action to apply to; not a cursor or highlighted text inside it',
		examples: ['ticked rows', 'chosen files', "the editor's selected blocks"],
	},
	{
		name: 'sf-on-current',
		kind: 'state',
		description: "The one that's on right now",
		examples: [
			'a pressed toggle',
			'a switch turned on',
			"the page you're on in a menu",
			'the highlighted option Enter would pick',
		],
	},
	{
		name: 'sf-on-ancestor',
		kind: 'state',
		description: 'On the way to the current one, but not it',
		examples: ["a menu item's parent", 'an earlier breadcrumb'],
	},
	{
		name: 'sf-on-dragging',
		kind: 'state',
		description: "It's being dragged",
	},

	// Context
	{
		name: 'sf-is-edge-top',
		kind: 'context',
		description: 'It touches the top edge of the screen',
		examples: ['a sheet sliding down from the top'],
	},
	{
		name: 'sf-is-edge-right',
		kind: 'context',
		description: 'It touches the right edge of the screen',
		examples: ['a full-bleed box'],
	},
	{
		name: 'sf-is-edge-bottom',
		kind: 'context',
		description: 'It touches the bottom edge of the screen',
		examples: ['a sheet rising from the bottom on a phone'],
	},
	{
		name: 'sf-is-edge-left',
		kind: 'context',
		description: 'It touches the left edge of the screen',
	},
	{
		name: 'sf-is-overflow-top',
		kind: 'context',
		description: 'More of its content is hidden past its top edge, to scroll to',
	},
	{
		name: 'sf-is-overflow-right',
		kind: 'context',
		description: 'More of its content is hidden past its right edge, to scroll to',
	},
	{
		name: 'sf-is-overflow-bottom',
		kind: 'context',
		description: 'More of its content is hidden past its bottom edge, to scroll to',
	},
	{
		name: 'sf-is-overflow-left',
		kind: 'context',
		description: 'More of its content is hidden past its left edge, to scroll to',
	},
	{
		name: 'sf-is-overlay',
		kind: 'context',
		description: 'It floats over other content',
		examples: [
			'a floating toolbar',
			'a toast',
			'a badge placed on a box with sl-over',
			'a caption placed over a picture',
		],
	},
	{
		name: 'sf-is-sticky',
		kind: 'context',
		description:
			"It's pinned to its scroll area's edge right now, with content passing under it",
		examples: ["the editor's top bar"],
	},
	{
		name: 'sf-is-contained',
		kind: 'context',
		description: 'It sits inside a box that already sets it apart',
		examples: ['a button in a toolbar', 'a row in a menu'],
	},
	{
		name: 'sf-is-nested',
		kind: 'context',
		description: 'A group inside another group of the same kind, worn at every level',
		examples: ['a submenu', "a tree's level", 'a reply thread'],
	},
	{
		name: 'sf-flush',
		kind: 'context',
		description: "Its content reaches its box's edges, with no room kept inside",
		examples: ['a card whose picture runs to its edges'],
	},
	{
		name: 'sf-is-loading',
		kind: 'context',
		description: "It's waiting for something to finish",
		examples: ['a button whose action is running'],
	},
	{
		name: 'sf-is-error',
		kind: 'context',
		cascadeOrder: ERROR_ORDER,
		description: 'Something in it is wrong and needs fixing',
		examples: ['a field with an invalid entry', 'a block with a problem'],
	},
	{
		name: 'sf-is-warning',
		kind: 'context',
		description: "Something in it needs a look but isn't wrong",
		examples: ['a weak password', 'a block the editor suggests changing'],
	},
	{
		name: 'sf-is-disabled',
		kind: 'context',
		description: 'Out of action here: present, but not doing its usual job in this place',
		examples: [
			"a session this program didn't open",
			"a setting that doesn't apply right now",
		],
	},
	// Last of the context classes, so coming and going shows over the other facts.
	{
		name: 'sf-is-entering',
		kind: 'context',
		description: "It's on its way in: it has just been shown",
		examples: ['a sheet opening', 'a toast appearing'],
	},
	{
		name: 'sf-is-leaving',
		kind: 'context',
		description: "It's on its way out: it will be hidden or removed shortly",
		examples: ['a sheet closing', 'a menu closing'],
	},

	// Bundles that set a box apart
	{
		name: 'sf-boundary-top',
		kind: 'bundle',
		description: "Set apart from what's around it on its top side",
	},
	{
		name: 'sf-boundary-bottom',
		kind: 'bundle',
		description: "Set apart from what's around it on its bottom side",
	},
	{
		name: 'sf-boundary-left',
		kind: 'bundle',
		description: "Set apart from what's around it on its left side",
	},
	{
		name: 'sf-boundary-right',
		kind: 'bundle',
		description: "Set apart from what's around it on its right side",
	},
	{
		name: 'sf-boundary-x',
		kind: 'bundle',
		description: "Set apart from what's around it on its left and right sides",
	},
	{
		name: 'sf-boundary-y',
		kind: 'bundle',
		description: "Set apart from what's around it on its top and bottom sides",
	},
	{
		name: 'sf-boundary',
		kind: 'bundle',
		description: "Set apart from what's around it on every side",
	},
	{
		name: 'sf-divide-x',
		kind: 'bundle',
		description: 'Its children are set apart from each other, side by side',
	},
	{
		name: 'sf-divide-y',
		kind: 'bundle',
		description: 'Its children are set apart from each other, one above another',
	},

	// Layouts
	{ name: 'sl-stack', kind: 'layout', description: 'Places its blocks one above another' },
	{
		name: 'sl-cluster',
		kind: 'layout',
		description: "Places its items side by side, wrapping onto new lines when they don't fit",
		examples: ['a row of buttons', 'a list of tags'],
	},
	{
		name: 'sl-columns',
		kind: 'layout',
		description: 'Places its items in columns side by side, equal or in set proportions',
		examples: ['three cards in a row'],
	},
	{
		name: 'sl-split',
		kind: 'layout',
		description: 'Two sides, side by side: one keeps its width, the other takes the rest',
		examples: ['a menu beside content', 'a label beside its field'],
	},
	{
		name: 'sl-center',
		kind: 'layout',
		description: 'Makes it a centred reading column, no wider than a comfortable line length',
		examples: ["an article's text"],
	},
	{
		name: 'sl-inset',
		kind: 'layout',
		description:
			"Places its blocks one above another inside side margins; its content starts on the margins' inner edge (the inset line)",
		examples: ['a page'],
	},
	{
		name: 'sl-bleed',
		kind: 'layout',
		description: "Reaches across its inset's side margins to its edges",
		examples: ['a full-width picture', 'a full-bleed box'],
	},
	{
		name: 'sl-inset-line',
		kind: 'layout',
		description: 'Puts its content back on the inset line while its box spans the margins',
		examples: ["a full-bleed box's text lined up with the page's text"],
	},
	{
		name: 'sl-cover',
		kind: 'layout',
		description: "Fills at least the screen's height, its content centred",
		examples: ['an empty state', 'a hero section', 'a sign-in form'],
	},
	{ name: 'sl-align-y-start', kind: 'layout', description: 'Puts its content at the top' },
	{
		name: 'sl-align-y-center',
		kind: 'layout',
		description: 'Puts its content in the middle, up and down',
	},
	{ name: 'sl-align-y-end', kind: 'layout', description: 'Puts its content at the bottom' },
	{
		name: 'sl-align-x-start',
		kind: 'layout',
		description: 'Puts its content at the start of the line: the left in left-to-right text',
	},
	{
		name: 'sl-align-x-center',
		kind: 'layout',
		description: 'Puts its content in the middle, sideways',
	},
	{
		name: 'sl-align-x-end',
		kind: 'layout',
		description: 'Puts its content at the end of the line: the right in left-to-right text',
	},
	{
		name: 'sl-over',
		kind: 'layout',
		description: "Sits over the box it's in, out of the flow; alone it covers the box",
		examples: ["a badge on a card's corner", 'a caption over a picture'],
	},
	{
		name: 'sl-row',
		kind: 'layout',
		description:
			"A row of a grid layout that spans every column and places its own items on the layout's columns, so separate rows line up",
		examples: ["a form's names and fields"],
	},
	{
		name: 'sl-grid',
		kind: 'layout',
		description: 'Places its items in as many equal columns as fit, each at least a set width',
		examples: ['a gallery of cards'],
	},
	{
		name: 'sl-aspect-16-9',
		kind: 'layout',
		description: 'A wide aspect ratio, 16 wide to 9 high',
		examples: ['a video'],
	},
	{
		name: 'sl-aspect-4-3',
		kind: 'layout',
		description: 'An aspect ratio 4 wide to 3 high',
		examples: ['a photo'],
	},
	{
		name: 'sl-aspect-1-1',
		kind: 'layout',
		description: 'As wide as it is tall',
		examples: ['a thumbnail'],
	},
	{
		name: 'sl-aspect-9-16',
		kind: 'layout',
		description: 'A tall aspect ratio, 9 wide to 16 high',
		examples: ['a phone video'],
	},
	{
		name: 'sl-collapse-xs',
		kind: 'layout',
		description:
			'Stacks its items into one column when the space around it is at or below the xs breakpoint',
	},
	{
		name: 'sl-collapse-sm',
		kind: 'layout',
		description:
			'Stacks its items into one column when the space around it is at or below the sm breakpoint',
	},
	{
		name: 'sl-collapse-md',
		kind: 'layout',
		description:
			'Stacks its items into one column when the space around it is at or below the md breakpoint',
	},
	{
		name: 'sl-hide-below-xs',
		kind: 'layout',
		description: 'Hidden when the space around it is at or below the xs breakpoint',
		examples: ['a row of links that a menu button replaces'],
	},
	{
		name: 'sl-hide-below-sm',
		kind: 'layout',
		description: 'Hidden when the space around it is at or below the sm breakpoint',
	},
	{
		name: 'sl-hide-below-md',
		kind: 'layout',
		description: 'Hidden when the space around it is at or below the md breakpoint',
	},
	{
		name: 'sl-show-below-xs',
		kind: 'layout',
		description: 'Shown only when the space around it is at or below the xs breakpoint',
		examples: ['the menu button that replaces a row of links'],
	},
	{
		name: 'sl-show-below-sm',
		kind: 'layout',
		description: 'Shown only when the space around it is at or below the sm breakpoint',
	},
	{
		name: 'sl-show-below-md',
		kind: 'layout',
		description: 'Shown only when the space around it is at or below the md breakpoint',
	},
	{
		name: 'sl-object-cover',
		kind: 'layout',
		description: 'Its picture fills its box, cropped to fit',
		examples: ["a card's photo"],
	},
	{
		name: 'sl-object-contain',
		kind: 'layout',
		description:
			'Its picture shows whole inside its box, leaving space beside it, or above and below it',
	},
	{
		name: 'sl-object-fill',
		kind: 'layout',
		description: 'Its picture is stretched to fill its box exactly',
	},
	{
		name: 'sl-object-none',
		kind: 'layout',
		description: 'Its picture shows at its own size, cut off by its box',
	},
	{
		name: 'sl-scroll-x',
		kind: 'layout',
		description: 'A scroll area: content wider than it scrolls sideways',
		examples: ['a row of chips too long for the screen'],
	},
	{
		name: 'sl-squeeze',
		kind: 'layout',
		description:
			"Keeps a cluster's items on one line by narrowing them: text wraps, icons and controls keep their size",
		examples: ['a menu row'],
	},
	{
		name: 'sl-scroll-y',
		kind: 'layout',
		description: 'A scroll area: content taller than it scrolls up and down',
		examples: ['a long menu'],
	},
	{
		name: 'sl-scrollbars',
		kind: 'layout',
		description:
			'A scroll area whose scrollbars show, for content too big to find your way round without them',
		examples: ['a large grid or table'],
	},
	{
		name: 'sl-scroll-frame',
		kind: 'layout',
		description:
			'A box round one scroll area whose edges can hold things outside the scrolling part',
		examples: ['signs of more content', "a carousel's arrows"],
	},
	{
		name: 'sl-pin-top',
		kind: 'layout',
		description: "Stays at its scroll area's top edge while content scrolls under it",
		examples: ["a table's header row"],
	},
	{
		name: 'sl-pin-right',
		kind: 'layout',
		description: "Stays at its scroll area's right edge while content scrolls under it",
	},
	{
		name: 'sl-pin-bottom',
		kind: 'layout',
		description: "Stays at its scroll area's bottom edge while content scrolls under it",
		examples: ['a footer bar'],
	},
	{
		name: 'sl-pin-left',
		kind: 'layout',
		description: "Stays at its scroll area's left edge while content scrolls under it",
	},
]
