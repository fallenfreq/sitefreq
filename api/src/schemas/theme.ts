import { PSEUDO_ELEMENTS_WITH_A_THEME_LOOK } from '@sitefreq/design-system/elements'
import { THEME_PROPERTY_PLACES } from '@sitefreq/design-system/themeProperties'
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

// How a theme is stored: T-185's "The tables". Every row inside a theme has a UUIDv7 id chosen in
// code, as installing a theme is one batch. A blank column means only "there isn't one", except
// in `theme_settings` (its comment). Keys that refuse a delete in use are SQLite's default, no
// action, so deleting a theme can cascade through rows that read each other.

// ─── Themes ──────────────────────────────────────────────────────────────
// UUID-keyed for global uniqueness — themes can be exported, shared, and
// imported between instances without slug collisions. `name` is the
// author's canonical display name. `activation_class` is system-assigned
// (stable across renames; saved content references it through the cascade). It names the
// theme, not the release, so installed themes may share one (a new version of Dark keeps
// `theme-dark`); two enabled ones may not (`setEnabledThemes`).

export const themes = sqliteTable(
	'themes',
	{
		id: text('id', { length: 36 }).primaryKey(),
		version: text('version', { length: 32 }).notNull().default('1.0.0'),
		name: text('name', { length: 256 }).notNull(),
		activationClass: text('activation_class', { length: 64 }),
		// Unused: the enabled list decides the main theme. Goes in T-190's second migration.
		isRoot: integer('is_root', { mode: 'boolean' }).notNull().default(false),
		// The theme it builds on. Blank: a main theme.
		parentThemeId: text('parent_theme_id', { length: 36 }).references(
			(): AnySQLiteColumn => themes.id,
		),
		// Blank: no note.
		note: text('note'),
		createdAt: integer('created_at', { mode: 'timestamp' })
			.notNull()
			.$defaultFn(() => new Date()),
		updatedAt: integer('updated_at', { mode: 'timestamp' })
			.notNull()
			.$defaultFn(() => new Date()),
	},
	(table) => [index('themes_parent_theme_id_idx').on(table.parentThemeId)],
)

// ─── Enabled themes ──────────────────────────────────────────────────────
// The installed themes whose CSS is written, in order: position 0 is the main theme, the rest
// follow it. An installed theme not listed writes nothing. No cascade: an enabled theme can't be
// deleted. Written only whole, by `setEnabledThemes`.

export const enabledThemes = sqliteTable(
	'enabled_themes',
	{
		themeId: text('theme_id', { length: 36 })
			.primaryKey()
			.references(() => themes.id),
		position: integer('position').notNull(),
	},
	(table) => [uniqueIndex('enabled_themes_position_unique').on(table.position)],
)

// Goes in T-190's second migration, with `class_rules` and `class_rule_classes`: replaced by
// `theme_settings`.
export const themeTokens = sqliteTable(
	'theme_tokens',
	{
		themeId: text('theme_id', { length: 36 })
			.notNull()
			.references(() => themes.id, { onDelete: 'cascade' }),
		name: text('name', { length: 128 }).notNull(),
		value: text('value', { length: 512 }).notNull(),
		kind: text('kind', { length: 32 }).notNull(),
	},
	(table) => [primaryKey({ columns: [table.themeId, table.name] })],
)

// ─── Class vocabulary ────────────────────────────────────────────────────
// What sf-/sl- classes are admitted. `kind` drives layer assignment and
// canonical class ordering inside compound selectors. `pseudo` moves to
// `class_pseudo_classes` and goes in T-190's second migration.
// `cascade_order` breaks ties between classes of equal specificity in the same
// layer: higher is written later and wins (a modifier beats what it modifies).
// It never crosses layers and never beats a more specific selector. Global and
// maintainer-owned — themes can't reorder what classes mean. Seeded from
// design-system/vocabulary.ts, which holds each class's meaning too.

export const classVocabulary = sqliteTable('class_vocabulary', {
	name: text('name', { length: 128 }).primaryKey(),
	kind: text('kind', { length: 32 }).notNull(),
	pseudo: text('pseudo', { length: 32 }),
	cascadeOrder: integer('cascade_order').notNull().default(0),
	// Nullable so the column can be added to existing rows; the CSS signature reads max().
	updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
})

// The pseudo-class a state class carries (`sf-on-hover` → `:hover`). Apart from
// `class_vocabulary`, where it was blank for every class but the "on" states.
export const classPseudoClasses = sqliteTable('class_pseudo_classes', {
	className: text('class_name', { length: 128 })
		.primaryKey()
		.references(() => classVocabulary.name, { onDelete: 'cascade' }),
	pseudo: text('pseudo', { length: 32 }).notNull(),
})

// ─── Lists a theme's rows name ───────────────────────────────────────────
// Seeded from code, so the database refuses a row naming something not on the list, and an
// entry in use can't be deleted.

// An element a rule may name. `must_wear_sf`: a rule naming it needs an sf- class too (the design
// system's ELEMENTS_WITH_A_THEME_LOOK); its GENERIC_BOXES, `div` and `span`, don't.
export const themeElements = sqliteTable('theme_elements', {
	name: text('name', { length: 64 }).primaryKey(),
	mustWearSf: integer('must_wear_sf', { mode: 'boolean' }).notNull(),
})

// A CSS property a theme may set: longhands, and the properties CSS doesn't split. Where it may
// be set, and whether it passes down, as the design system's list holds them. Its grammar is the
// browsers' data, read by the install check (T-180).
export const cssProperties = sqliteTable('css_properties', {
	name: text('name', { length: 64 }).primaryKey(),
	place: text('place', { enum: THEME_PROPERTY_PLACES }).notNull(),
	passesDown: integer('passes_down', { mode: 'boolean' }).notNull(),
})

// The spec's tokens and parts. A spec part's name is its whole custom property (`--sf-divider`);
// it has no stored default, as a theme reading it gives its own "or else".
export const designTokens = sqliteTable('design_tokens', {
	name: text('name', { length: 128 }).primaryKey(),
})
export const specParts = sqliteTable('spec_parts', {
	name: text('name', { length: 128 }).primaryKey(),
})

// ─── A theme's parts ─────────────────────────────────────────────────────
// `name` in CSS spelling (`fill-alpha`, written `--sfp-<theme class>-fill-alpha`); `label` the
// editor's; `value_type` in CSS's value definition syntax; `worked_out`: a formula part, which no
// rule sets. Its default or formula is a whole-theme setting; the reason for it is `note` here.

export const parts = sqliteTable(
	'parts',
	{
		id: text('id', { length: 36 }).primaryKey(),
		themeId: text('theme_id', { length: 36 })
			.notNull()
			.references(() => themes.id, { onDelete: 'cascade' }),
		name: text('name', { length: 128 }).notNull(),
		label: text('label', { length: 128 }).notNull(),
		valueType: text('value_type', { length: 256 }).notNull(),
		passesDown: integer('passes_down', { mode: 'boolean' }).notNull(),
		workedOut: integer('worked_out', { mode: 'boolean' }).notNull(),
		// Blank: no note.
		note: text('note'),
	},
	(table) => [uniqueIndex('parts_theme_id_name_unique').on(table.themeId, table.name)],
)

// ─── A theme's rules: shapes and their classes ───────────────────────────
// A rule is the shape it styles; what it sets are its settings. `shape_key` is the shape written
// as text by one function, unique per theme, so a theme can't hold a shape twice. It repeats the
// other columns and the class rows, so a shape is never edited once written: changing what a rule
// styles writes a new shape and moves its settings. The app's check makes the key again and
// compares.

// Inside an element; when a child wears classes; when something within wears them.
export const SHAPE_RELATIONS = ['inside', 'hasChild', 'has'] as const
// Which element wears a shape's class: the styled one, or the one its relation names.
export const CLASS_WEARERS = ['styled', 'related'] as const

export const themeRules = sqliteTable(
	'theme_rules',
	{
		id: text('id', { length: 36 }).primaryKey(),
		themeId: text('theme_id', { length: 36 })
			.notNull()
			.references(() => themes.id, { onDelete: 'cascade' }),
		// Blank: no element named.
		element: text('element', { length: 64 }).references(() => themeElements.name),
		// Blank: the element itself.
		decoration: text('decoration', { enum: PSEUDO_ELEMENTS_WITH_A_THEME_LOOK }),
		keyboardFocus: integer('keyboard_focus', { mode: 'boolean' }).notNull(),
		// Blank: no other element.
		relation: text('relation', { enum: SHAPE_RELATIONS }),
		shapeKey: text('shape_key', { length: 2048 }).notNull(),
		// Blank: no note.
		note: text('note'),
	},
	(table) => [
		uniqueIndex('theme_rules_theme_id_shape_key_unique').on(table.themeId, table.shapeKey),
		// The pair settings point at, so a setting can't sit on another theme's shape.
		uniqueIndex('theme_rules_theme_id_id_unique').on(table.themeId, table.id),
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
// A theme giving a token, spec part, part or property a value, on a shape or (blank `rule_id`)
// for the whole theme. The one table with blanks by kind: each row fills exactly one of its four
// targets, a `CHECK` says so, and each scope and target pair has its own unique index (T-185's
// "The one exception to the blank rule"). A whole-theme setting of a part is the declaring
// theme's default or formula, or a child's theme-wide value.
//
// `value` is the file's value as JSON, with each read of a part, token or spec part replaced by
// a number whose row is in the read tables below (T-185's "A stored value"). Read and written
// only through the stored value's schema and its one writer, never typed here. Its size limit is
// the app's, in pieces. Unset is JSON's `null`.
//
// The two `CHECK`s are SQL: a check returns nothing to the app, so it asserts no type. The final
// one-target check is here from the first migration, as changing it rebuilds the table, and a
// rebuild on D1 deletes the read rows (T-185's "Rebuilding `theme_settings`").

export const themeSettings = sqliteTable(
	'theme_settings',
	{
		id: text('id', { length: 36 }).primaryKey(),
		themeId: text('theme_id', { length: 36 })
			.notNull()
			.references(() => themes.id, { onDelete: 'cascade' }),
		// Blank: for the whole theme.
		ruleId: text('rule_id', { length: 36 }),
		tokenName: text('token_name', { length: 128 }).references(() => designTokens.name),
		specPart: text('spec_part', { length: 128 }).references(() => specParts.name),
		partId: text('part_id', { length: 36 }).references(() => parts.id),
		property: text('property', { length: 64 }).references(() => cssProperties.name),
		value: text('value').notNull(),
		// Blank: no note.
		note: text('note'),
	},
	(table) => [
		foreignKey({
			columns: [table.themeId, table.ruleId],
			foreignColumns: [themeRules.themeId, themeRules.id],
		}).onDelete('cascade'),
		check(
			'theme_settings_one_target',
			sql`(${table.tokenName} IS NOT NULL) + (${table.specPart} IS NOT NULL) + (${table.partId} IS NOT NULL) + (${table.property} IS NOT NULL) = 1`,
		),
		check('theme_settings_value_json', sql`json_valid(${table.value})`),
		index('theme_settings_theme_id_rule_id_idx').on(table.themeId, table.ruleId),
		index('theme_settings_token_name_idx').on(table.tokenName),
		index('theme_settings_spec_part_idx').on(table.specPart),
		index('theme_settings_part_id_idx').on(table.partId),
		index('theme_settings_property_idx').on(table.property),
		// One per scope and target. A unique index never matches a blank, so a row with another
		// target never clashes; the `where`s keep each index to its own rows.
		uniqueIndex('theme_settings_theme_token_unique')
			.on(table.themeId, table.tokenName)
			.where(isNotNull(table.tokenName)),
		uniqueIndex('theme_settings_theme_part_unique')
			.on(table.themeId, table.partId)
			.where(isNull(table.ruleId)),
		uniqueIndex('theme_settings_theme_property_unique')
			.on(table.themeId, table.property)
			.where(isNull(table.ruleId)),
		uniqueIndex('theme_settings_rule_spec_part_unique')
			.on(table.ruleId, table.specPart)
			.where(isNotNull(table.specPart)),
		uniqueIndex('theme_settings_rule_part_unique')
			.on(table.ruleId, table.partId)
			.where(isNotNull(table.partId)),
		uniqueIndex('theme_settings_rule_property_unique')
			.on(table.ruleId, table.property)
			.where(isNotNull(table.property)),
		// The pair made properties' shapes point at.
		uniqueIndex('theme_settings_id_property_unique').on(table.id, table.property),
	],
)

// A shape a property made from parts is written on. Keyed to the setting with its property, so
// only a property setting is joined and the property can't differ from it; a shape joins at
// most one made property per property. A child theme's shape may join its parent's.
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

// ─── What a value reads ──────────────────────────────────────────────────
// One row per numbered read in a setting's value, a table per kind of read. The same thing read
// twice keeps one number. A part, token or spec part still read can't be deleted.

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

// ─── Class rules + junction ──────────────────────────────────────────────
// Go in T-190's second migration: replaced by `theme_rules` and `theme_rule_classes`.
// Per-theme CSS rules. A rule's selector is built from its set of classes
// (junction-joined, canonically ordered as the CSS is written) plus any pseudo
// suffixes from the state classes involved. The junction's FK on
// `class_name` guarantees only known vocabulary appears in selectors.

export const classRules = sqliteTable(
	'class_rules',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		themeId: text('theme_id', { length: 36 })
			.notNull()
			.references(() => themes.id, { onDelete: 'cascade' }),
		cssProperty: text('css_property', { length: 64 }).notNull(),
		value: text('value', { length: 512 }).notNull(),
		// Pseudo-class or pseudo-element appended to the final selector (e.g. ':hover',
		// '::before'). Distinct from classVocabulary.pseudo which carries state pseudo-classes
		// intrinsic to a class's meaning. Rule-level pseudo controls WHEN/WHERE the CSS applies.
		pseudo: text('pseudo', { length: 64 }),
		// HTML element type joined with the vocabulary classes, placed first in the
		// compound selector: element='button' + classes=[sf-variant-danger] →
		// button.sf-variant-danger. Analogous to .sf-depth-1.sf-variant-featured but with an
		// element type as the leading part. Element selectors (no classes) are written to
		// sf-element — a base style layer below sf-bundle, so any bundle/variant/state layered on
		// top wins predictably. Compound selectors take the layer of their highest-kind class.
		// Validated against the design system's elements in code.
		elementSelector: text('element_selector', { length: 64 }),
		createdAt: integer('created_at', { mode: 'timestamp' })
			.notNull()
			.$defaultFn(() => new Date()),
	},
	(table) => [index('class_rules_theme_id_idx').on(table.themeId)],
)

export const classRuleClasses = sqliteTable(
	'class_rule_classes',
	{
		ruleId: integer('rule_id')
			.notNull()
			.references(() => classRules.id, { onDelete: 'cascade' }),
		className: text('class_name', { length: 128 })
			.notNull()
			.references(() => classVocabulary.name),
	},
	(table) => [
		primaryKey({ columns: [table.ruleId, table.className] }),
		index('class_rule_classes_class_name_idx').on(table.className),
	],
)

// ─── Inferred types ──────────────────────────────────────────────────────

export type Theme = typeof themes.$inferSelect
export type NewTheme = typeof themes.$inferInsert
export type ThemeToken = typeof themeTokens.$inferSelect
export type NewThemeToken = typeof themeTokens.$inferInsert
export type ClassVocabulary = typeof classVocabulary.$inferSelect
export type NewClassVocabulary = typeof classVocabulary.$inferInsert
export type ClassRule = typeof classRules.$inferSelect
export type NewClassRule = typeof classRules.$inferInsert
export type ClassRuleClass = typeof classRuleClasses.$inferSelect
export type NewClassRuleClass = typeof classRuleClasses.$inferInsert
