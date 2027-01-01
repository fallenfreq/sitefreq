import { isNotNull, isNull, sql } from 'drizzle-orm'
import {
	type AnySQLiteColumn,
	check,
	foreignKey,
	index,
	integer,
	primaryKey,
	sqliteTable,
	text,
	uniqueIndex,
} from 'drizzle-orm/sqlite-core'

// How a theme is stored: T-185's "The tables", with a theme apart from its releases (T-224). Every
// row inside a release has an id: a UUID chosen in code, as installing a release is one batch. A
// blank column means only "there isn't one", except in `theme_settings` (its comment). Keys that
// refuse a delete in use are SQLite's default, no action, so deleting a release can cascade
// through rows that read each other.

// ─── Themes and their releases ───────────────────────────────────────────
// A theme is its ID, its author and the theme it builds on, the same in every release: a fork, or
// one built on another parent, is a new theme. Everything else is a release's, and a release is
// never edited.

export const themes = sqliteTable(
	'themes',
	{
		id: text('id', { length: 36 }).primaryKey(),
		// The store account that releases it. Blank: none, a site's own theme.
		author: text('author', { length: 64 }),
		// The theme it builds on, by the theme's ID, so it stays on whichever release of its parent
		// is on, within its own release's `parent_versions`. Blank: a main theme. It never changes,
		// so a main theme with children can't become a child, which would make them three deep.
		parentThemeId: text('parent_theme_id', { length: 36 }).references(
			(): AnySQLiteColumn => themes.id,
		),
		createdAt: integer('created_at', { mode: 'timestamp' })
			.notNull()
			.$defaultFn(() => new Date()),
	},
	(table) => [index('themes_parent_theme_id_idx').on(table.parentThemeId)],
)

// Whether a theme is light or dark, as CSS's `color-scheme` says it: the browser draws its own
// parts (scrollbars, form controls) to match (T-343).
export const COLOR_SCHEMES = ['light', 'dark'] as const
export type ColorScheme = (typeof COLOR_SCHEMES)[number]

// One installed release of a theme. `activation_class` names the theme, not the release, so
// installed releases may share one; two that are on may not (`enabledList.ts`).
export const themeReleases = sqliteTable(
	'theme_releases',
	{
		id: text('id', { length: 36 }).primaryKey(),
		themeId: text('theme_id', { length: 36 })
			.notNull()
			.references(() => themes.id, { onDelete: 'cascade' }),
		version: text('version', { length: 32 }).notNull(),
		name: text('name', { length: 64 }).notNull(),
		activationClass: text('activation_class', { length: 64 }),
		// The releases of its theme's parent it works with. Blank: a main theme's (held by the
		// check of what the tables store, storedCheck.ts).
		parentVersions: text('parent_versions', { length: 32 }),
		// The Sitefreq versions it works on, as its file's `engines.sitefreq` states them: `>=` the
		// version it was made on (T-206).
		sitefreqRange: text('sitefreq_range', { length: 32 }).notNull(),
		// The colour scheme of its code, by highlight.js's name. Blank: its parent's, or
		// the usual one for a main theme.
		codeColors: text('code_colors', { length: 64 }),
		colorScheme: text('color_scheme', { enum: COLOR_SCHEMES }).notNull(),
		// Blank: no note.
		note: text('note'),
		createdAt: integer('created_at', { mode: 'timestamp' })
			.notNull()
			.$defaultFn(() => new Date()),
	},
	(table) => [
		uniqueIndex('theme_releases_theme_id_version_unique').on(table.themeId, table.version),
		// The pair the enabled list points at, so a theme is on with one of its own releases.
		uniqueIndex('theme_releases_theme_id_id_unique').on(table.themeId, table.id),
	],
)

// ─── Enabled themes ──────────────────────────────────────────────────────
// The themes whose CSS is written, each with the release that's on, in order: position 0 is the
// main theme, the rest follow it. An installed release not listed writes nothing. No cascade: a
// release that's on can't be deleted. Written only whole (`enabledListWrites`).

export const enabledThemes = sqliteTable(
	'enabled_themes',
	{
		themeId: text('theme_id', { length: 36 }).primaryKey(),
		releaseId: text('release_id', { length: 36 }).notNull(),
		position: integer('position').notNull(),
	},
	(table) => [
		foreignKey({
			columns: [table.themeId, table.releaseId],
			foreignColumns: [themeReleases.themeId, themeReleases.id],
		}),
		uniqueIndex('enabled_themes_position_unique').on(table.position),
	],
)

// ─── The light and the dark theme ────────────────────────────────────────
// The themes the site's pages are drawn in, over the main theme, each one that's on. No light one:
// it's the main theme. No dark one: the site has no dark mode. Which can be either is
// enabledList.ts's to say. Written only with the enabled list (`enabledListWrites`), out before it and
// in after it: while one is here, its theme can't leave the list.

export const MODES = ['light', 'dark'] as const

export const modeThemes = sqliteTable(
	'mode_themes',
	{
		mode: text('mode', { enum: MODES }).primaryKey(),
		themeId: text('theme_id', { length: 36 })
			.notNull()
			.references(() => enabledThemes.themeId),
	},
	(table) => [uniqueIndex('mode_themes_theme_id_unique').on(table.themeId)],
)

// ─── The database's copy of the spec's names ─────────────────────────────
// Every name a theme's rows point at, by kind, so the database refuses a row naming one it hasn't
// and an entry in use can't be deleted: the classes, the elements a rule may name, the properties
// a theme may set, and the spec's tokens and parts. Only migrations write them (T-206): each
// release's adds the names it brings and removes none, so a theme made on an older release keeps
// what it can still write, a name since removed included. Names only: what each means is the
// code's (the design system's lists), which the editor and the build read; nothing reads it here.

export const classVocabulary = sqliteTable('class_vocabulary', {
	name: text('name', { length: 128 }).primaryKey(),
})

export const themeElements = sqliteTable('theme_elements', {
	name: text('name', { length: 64 }).primaryKey(),
})

export const cssProperties = sqliteTable('css_properties', {
	name: text('name', { length: 64 }).primaryKey(),
})

export const designTokens = sqliteTable('design_tokens', {
	name: text('name', { length: 128 }).primaryKey(),
})

// A spec part's name is its whole custom property (`--sf-divider`); it has no stored default, as a
// theme reading it gives its own "or else".
export const specParts = sqliteTable('spec_parts', {
	name: text('name', { length: 128 }).primaryKey(),
})

// ─── A release's parts ───────────────────────────────────────────────────
// `name` in CSS spelling (`fill-alpha`, written `--sfp-<theme class>_fill-alpha`); `label` the
// editor's; `value_type` in CSS's value definition syntax; `worked_out`: a formula part, which no
// rule sets. Its default or formula is a whole-theme setting; the reason for it is `note` here.

export const parts = sqliteTable(
	'parts',
	{
		id: text('id', { length: 36 }).primaryKey(),
		releaseId: text('release_id', { length: 36 })
			.notNull()
			.references(() => themeReleases.id, { onDelete: 'cascade' }),
		name: text('name', { length: 128 }).notNull(),
		label: text('label', { length: 128 }).notNull(),
		valueType: text('value_type', { length: 256 }).notNull(),
		passesDown: integer('passes_down', { mode: 'boolean' }).notNull(),
		workedOut: integer('worked_out', { mode: 'boolean' }).notNull(),
		// Blank: no note.
		note: text('note'),
	},
	(table) => [
		uniqueIndex('parts_release_id_name_unique').on(table.releaseId, table.name),
		// The pair settings point at, so a setting can't set another release's part.
		uniqueIndex('parts_release_id_id_unique').on(table.releaseId, table.id),
	],
)

// ─── A release's rules: shapes and their classes ─────────────────────────
// A rule is the shape it styles; what it sets are its settings. `shape_key` is the shape written
// as text by one function, unique per release, so a release can't hold a shape twice. It repeats
// the other columns and the class rows, so a shape is never edited once written: changing what a
// rule styles writes a new shape and moves its settings. The app's check makes the key again and
// compares.

// Inside an element; when a child wears classes; when something within wears them.
export const SHAPE_RELATIONS = ['inside', 'hasChild', 'has'] as const
// Which element wears a shape's class: the styled one, or the one its relation names.
export const CLASS_WEARERS = ['styled', 'related'] as const

export const themeRules = sqliteTable(
	'theme_rules',
	{
		id: text('id', { length: 36 }).primaryKey(),
		releaseId: text('release_id', { length: 36 })
			.notNull()
			.references(() => themeReleases.id, { onDelete: 'cascade' }),
		// Blank: no element named.
		element: text('element', { length: 64 }).references(() => themeElements.name),
		// Blank: the element itself. Text, not the spec's list: a theme made on an older release may
		// name one this release hasn't (T-206).
		decoration: text('decoration'),
		keyboardFocus: integer('keyboard_focus', { mode: 'boolean' }).notNull(),
		// Its state classes apply whether or not their browser states do (`.sf-on-hover`, not
		// `.sf-on-hover:hover`). Rules stored before it had none, so it defaults to false.
		inAnyState: integer('in_any_state', { mode: 'boolean' }).notNull().default(false),
		// Blank: no other element.
		relation: text('relation', { enum: SHAPE_RELATIONS }),
		shapeKey: text('shape_key', { length: 2048 }).notNull(),
		// Blank: no note.
		note: text('note'),
	},
	(table) => [
		uniqueIndex('theme_rules_release_id_shape_key_unique').on(table.releaseId, table.shapeKey),
		// The pair settings point at, so a setting can't sit on another release's shape.
		uniqueIndex('theme_rules_release_id_id_unique').on(table.releaseId, table.id),
		index('theme_rules_element_idx').on(table.element),
	],
)

export const themeRuleClasses = sqliteTable(
	'theme_rule_classes',
	{
		ruleId: text('rule_id', { length: 36 })
			.notNull()
			.references(() => themeRules.id, { onDelete: 'cascade' }),
		wornBy: text('worn_by', { enum: CLASS_WEARERS }).notNull(),
		className: text('class_name', { length: 128 })
			.notNull()
			.references(() => classVocabulary.name),
	},
	(table) => [
		primaryKey({ columns: [table.ruleId, table.wornBy, table.className] }),
		index('theme_rule_classes_class_name_idx').on(table.className),
	],
)

// ─── Settings ────────────────────────────────────────────────────────────
// A release giving a token, spec part, part, its parent's part or a property a value, on a shape
// or (blank `rule_id`) for the whole theme. The one table with blanks by kind: each row fills
// exactly one of its five targets, a `CHECK` says so, and each scope and target pair has its own
// unique index (T-185's "The one exception to the blank rule"). A whole-theme setting of a part is
// the release's default or formula; of its parent's part, a child's theme-wide value.
//
// A release's own part is its row (`part_id`, the release's own only); its parent's is its name
// (`parent_part`), as the child stays on whichever release of its parent is on (T-204). A name the
// parent lacks is the build's to report.
//
// `value` is the file's value as JSON, with each read of a part, its parent's part, a token or a
// spec part replaced by a number whose row is in the read tables below (T-185's "A stored value").
// Read and written only through the stored value's schema and its one writer, never typed here.
// Its size limit is the app's, in pieces. Unset is JSON's `null`.
//
// The two `CHECK`s are SQL: a check returns nothing to the app, so it asserts no type.

export const themeSettings = sqliteTable(
	'theme_settings',
	{
		id: text('id', { length: 36 }).primaryKey(),
		releaseId: text('release_id', { length: 36 })
			.notNull()
			.references(() => themeReleases.id, { onDelete: 'cascade' }),
		// Blank: for the whole theme.
		ruleId: text('rule_id', { length: 36 }),
		tokenName: text('token_name', { length: 128 }).references(() => designTokens.name),
		specPart: text('spec_part', { length: 128 }).references(() => specParts.name),
		partId: text('part_id', { length: 36 }),
		parentPart: text('parent_part', { length: 128 }),
		property: text('property', { length: 64 }).references(() => cssProperties.name),
		value: text('value').notNull(),
		// Blank: no note.
		note: text('note'),
	},
	(table) => [
		foreignKey({
			columns: [table.releaseId, table.ruleId],
			foreignColumns: [themeRules.releaseId, themeRules.id],
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.releaseId, table.partId],
			foreignColumns: [parts.releaseId, parts.id],
		}),
		check(
			'theme_settings_one_target',
			sql`(${table.tokenName} IS NOT NULL) + (${table.specPart} IS NOT NULL) + (${table.partId} IS NOT NULL) + (${table.parentPart} IS NOT NULL) + (${table.property} IS NOT NULL) = 1`,
		),
		check('theme_settings_value_json', sql`json_valid(${table.value})`),
		index('theme_settings_release_id_rule_id_idx').on(table.releaseId, table.ruleId),
		index('theme_settings_release_id_part_id_idx').on(table.releaseId, table.partId),
		index('theme_settings_token_name_idx').on(table.tokenName),
		index('theme_settings_spec_part_idx').on(table.specPart),
		index('theme_settings_property_idx').on(table.property),
		// One per scope and target. A unique index never matches a blank, so a row with another
		// target never clashes; the `where`s keep each index to its own rows.
		uniqueIndex('theme_settings_release_token_unique')
			.on(table.releaseId, table.tokenName)
			.where(isNotNull(table.tokenName)),
		uniqueIndex('theme_settings_release_part_unique')
			.on(table.releaseId, table.partId)
			.where(isNull(table.ruleId)),
		uniqueIndex('theme_settings_release_parent_part_unique')
			.on(table.releaseId, table.parentPart)
			.where(isNull(table.ruleId)),
		uniqueIndex('theme_settings_release_property_unique')
			.on(table.releaseId, table.property)
			.where(isNull(table.ruleId)),
		uniqueIndex('theme_settings_rule_spec_part_unique')
			.on(table.ruleId, table.specPart)
			.where(isNotNull(table.specPart)),
		uniqueIndex('theme_settings_rule_part_unique')
			.on(table.ruleId, table.partId)
			.where(isNotNull(table.partId)),
		uniqueIndex('theme_settings_rule_parent_part_unique')
			.on(table.ruleId, table.parentPart)
			.where(isNotNull(table.parentPart)),
		uniqueIndex('theme_settings_rule_property_unique')
			.on(table.ruleId, table.property)
			.where(isNotNull(table.property)),
		// The pair made properties' shapes point at.
		uniqueIndex('theme_settings_id_property_unique').on(table.id, table.property),
	],
)

// A shape a property its own release makes from parts is written on. Keyed to the setting with its
// property, so only a property setting is joined and the property can't differ from it. The
// setting is its own release's: the check of what the tables store holds that, as no key can
// (storedCheck.ts).
export const madePropertyShapes = sqliteTable(
	'made_property_shapes',
	{
		settingId: text('setting_id', { length: 36 }).notNull(),
		property: text('property', { length: 64 }).notNull(),
		ruleId: text('rule_id', { length: 36 })
			.notNull()
			.references(() => themeRules.id, { onDelete: 'cascade' }),
	},
	(table) => [
		primaryKey({ columns: [table.settingId, table.ruleId] }),
		foreignKey({
			columns: [table.settingId, table.property],
			foreignColumns: [themeSettings.id, themeSettings.property],
		}).onDelete('cascade'),
		uniqueIndex('made_property_shapes_rule_id_property_unique').on(
			table.ruleId,
			table.property,
		),
		index('made_property_shapes_setting_id_property_idx').on(table.settingId, table.property),
	],
)

// A child's shape joining a property its parent makes, by name, as the child stays on whichever
// release of its parent is on. A shape joins a property once across both tables: the check of
// what the tables store holds that.
export const parentMadePropertyShapes = sqliteTable(
	'parent_made_property_shapes',
	{
		ruleId: text('rule_id', { length: 36 })
			.notNull()
			.references(() => themeRules.id, { onDelete: 'cascade' }),
		property: text('property', { length: 64 })
			.notNull()
			.references(() => cssProperties.name),
	},
	(table) => [
		primaryKey({ columns: [table.ruleId, table.property] }),
		index('parent_made_property_shapes_property_idx').on(table.property),
	],
)

// ─── What a value reads ──────────────────────────────────────────────────
// One row per numbered read in a setting's value, a table per kind of read. The same thing read
// twice keeps one number. A part, token or spec part still read can't be deleted. A part read is
// of its own release's part: the check of what the tables store holds that.

export const settingPartReads = sqliteTable(
	'setting_part_reads',
	{
		settingId: text('setting_id', { length: 36 })
			.notNull()
			.references(() => themeSettings.id, { onDelete: 'cascade' }),
		number: integer('number').notNull(),
		partId: text('part_id', { length: 36 })
			.notNull()
			.references(() => parts.id),
	},
	(table) => [
		primaryKey({ columns: [table.settingId, table.number] }),
		uniqueIndex('setting_part_reads_setting_id_part_id_unique').on(
			table.settingId,
			table.partId,
		),
		index('setting_part_reads_part_id_idx').on(table.partId),
	],
)

// A read of the parent's part, by its name.
export const settingParentPartReads = sqliteTable(
	'setting_parent_part_reads',
	{
		settingId: text('setting_id', { length: 36 })
			.notNull()
			.references(() => themeSettings.id, { onDelete: 'cascade' }),
		number: integer('number').notNull(),
		partName: text('part_name', { length: 128 }).notNull(),
	},
	(table) => [
		primaryKey({ columns: [table.settingId, table.number] }),
		uniqueIndex('setting_parent_part_reads_setting_id_part_name_unique').on(
			table.settingId,
			table.partName,
		),
	],
)

export const settingTokenReads = sqliteTable(
	'setting_token_reads',
	{
		settingId: text('setting_id', { length: 36 })
			.notNull()
			.references(() => themeSettings.id, { onDelete: 'cascade' }),
		number: integer('number').notNull(),
		tokenName: text('token_name', { length: 128 })
			.notNull()
			.references(() => designTokens.name),
	},
	(table) => [
		primaryKey({ columns: [table.settingId, table.number] }),
		uniqueIndex('setting_token_reads_setting_id_token_name_unique').on(
			table.settingId,
			table.tokenName,
		),
		index('setting_token_reads_token_name_idx').on(table.tokenName),
	],
)

export const settingSpecPartReads = sqliteTable(
	'setting_spec_part_reads',
	{
		settingId: text('setting_id', { length: 36 })
			.notNull()
			.references(() => themeSettings.id, { onDelete: 'cascade' }),
		number: integer('number').notNull(),
		specPart: text('spec_part', { length: 128 })
			.notNull()
			.references(() => specParts.name),
	},
	(table) => [
		primaryKey({ columns: [table.settingId, table.number] }),
		uniqueIndex('setting_spec_part_reads_setting_id_spec_part_unique').on(
			table.settingId,
			table.specPart,
		),
		index('setting_spec_part_reads_spec_part_idx').on(table.specPart),
	],
)
