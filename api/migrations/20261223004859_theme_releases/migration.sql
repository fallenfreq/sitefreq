-- T-224: a theme stored apart from its releases. Written by drizzle-kit, but for four things
-- done by hand: the two statements below, NOT NULL on its text keys (docs/database.md,
-- "Migrations"), the closing design save, and each unique index another table's key points at
-- moved to just after its table is made, as D1 checks keys throughout a migration and refuses a
-- key whose target has no unique index yet. The theme rows are emptied first, so its table
-- rebuilds run on empty tables: on D1 a rebuild's DROP TABLE would cascade, and the new NOT NULL
-- release columns have nothing to copy. Live holds only the seeded Root and Dark, which the seed
-- loads again. The database's copy of the spec's names is kept (T-206).
DELETE FROM `enabled_themes`;--> statement-breakpoint
DELETE FROM `themes`;--> statement-breakpoint
CREATE TABLE `parent_made_property_shapes` (
	`rule_id` text(36) NOT NULL,
	`property` text(64) NOT NULL,
	CONSTRAINT `parent_made_property_shapes_pk` PRIMARY KEY(`rule_id`, `property`),
	CONSTRAINT `fk_parent_made_property_shapes_rule_id_theme_rules_id_fk` FOREIGN KEY (`rule_id`) REFERENCES `theme_rules`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_parent_made_property_shapes_property_css_properties_name_fk` FOREIGN KEY (`property`) REFERENCES `css_properties`(`name`)
);
--> statement-breakpoint
CREATE TABLE `setting_parent_part_reads` (
	`setting_id` text(36) NOT NULL,
	`number` integer NOT NULL,
	`part_name` text(128) NOT NULL,
	CONSTRAINT `setting_parent_part_reads_pk` PRIMARY KEY(`setting_id`, `number`),
	CONSTRAINT `fk_setting_parent_part_reads_setting_id_theme_settings_id_fk` FOREIGN KEY (`setting_id`) REFERENCES `theme_settings`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `theme_releases` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`theme_id` text(36) NOT NULL,
	`version` text(32) NOT NULL,
	`name` text(256) NOT NULL,
	`activation_class` text(64),
	`parent_theme_id` text(36),
	`parent_versions` text(32),
	`sitefreq_range` text(32) NOT NULL,
	`file_hash` text(64) NOT NULL,
	`note` text,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_theme_releases_theme_id_themes_id_fk` FOREIGN KEY (`theme_id`) REFERENCES `themes`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_theme_releases_parent_theme_id_themes_id_fk` FOREIGN KEY (`parent_theme_id`) REFERENCES `themes`(`id`),
	CONSTRAINT "theme_releases_parent_both_or_neither" CHECK(("parent_theme_id" IS NULL) = ("parent_versions" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `theme_releases_theme_id_id_unique` ON `theme_releases` (`theme_id`,`id`);--> statement-breakpoint
ALTER TABLE `enabled_themes` ADD `release_id` text(36) NOT NULL;--> statement-breakpoint
ALTER TABLE `parts` ADD `release_id` text(36) NOT NULL REFERENCES theme_releases(id) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `theme_rules` ADD `release_id` text(36) NOT NULL REFERENCES theme_releases(id) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `theme_settings` ADD `release_id` text(36) NOT NULL REFERENCES theme_releases(id) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `theme_settings` ADD `parent_part` text(128);--> statement-breakpoint
ALTER TABLE `themes` ADD `author` text(64);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_enabled_themes` (
	`theme_id` text(36) PRIMARY KEY NOT NULL,
	`release_id` text(36) NOT NULL,
	`position` integer NOT NULL,
	CONSTRAINT `fk_enabled_themes_theme_id_release_id_theme_releases_theme_id_id_fk` FOREIGN KEY (`theme_id`,`release_id`) REFERENCES `theme_releases`(`theme_id`,`id`)
);
--> statement-breakpoint
INSERT INTO `__new_enabled_themes`(`theme_id`, `position`) SELECT `theme_id`, `position` FROM `enabled_themes`;--> statement-breakpoint
DROP TABLE `enabled_themes`;--> statement-breakpoint
ALTER TABLE `__new_enabled_themes` RENAME TO `enabled_themes`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_parts` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`release_id` text(36) NOT NULL,
	`name` text(128) NOT NULL,
	`label` text(128) NOT NULL,
	`value_type` text(256) NOT NULL,
	`passes_down` integer NOT NULL,
	`worked_out` integer NOT NULL,
	`note` text,
	CONSTRAINT `fk_parts_release_id_theme_releases_id_fk` FOREIGN KEY (`release_id`) REFERENCES `theme_releases`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `__new_parts`(`id`, `name`, `label`, `value_type`, `passes_down`, `worked_out`, `note`) SELECT `id`, `name`, `label`, `value_type`, `passes_down`, `worked_out`, `note` FROM `parts`;--> statement-breakpoint
DROP TABLE `parts`;--> statement-breakpoint
ALTER TABLE `__new_parts` RENAME TO `parts`;--> statement-breakpoint
CREATE UNIQUE INDEX `parts_release_id_id_unique` ON `parts` (`release_id`,`id`);--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_theme_rules` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`release_id` text(36) NOT NULL,
	`element` text(64),
	`decoration` text,
	`keyboard_focus` integer NOT NULL,
	`relation` text,
	`shape_key` text(2048) NOT NULL,
	`note` text,
	CONSTRAINT `fk_theme_rules_release_id_theme_releases_id_fk` FOREIGN KEY (`release_id`) REFERENCES `theme_releases`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_theme_rules_element_theme_elements_name_fk` FOREIGN KEY (`element`) REFERENCES `theme_elements`(`name`)
);
--> statement-breakpoint
INSERT INTO `__new_theme_rules`(`id`, `element`, `decoration`, `keyboard_focus`, `relation`, `shape_key`, `note`) SELECT `id`, `element`, `decoration`, `keyboard_focus`, `relation`, `shape_key`, `note` FROM `theme_rules`;--> statement-breakpoint
DROP TABLE `theme_rules`;--> statement-breakpoint
ALTER TABLE `__new_theme_rules` RENAME TO `theme_rules`;--> statement-breakpoint
CREATE UNIQUE INDEX `theme_rules_release_id_id_unique` ON `theme_rules` (`release_id`,`id`);--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_theme_settings` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`release_id` text(36) NOT NULL,
	`rule_id` text(36),
	`token_name` text(128),
	`spec_part` text(128),
	`part_id` text(36),
	`parent_part` text(128),
	`property` text(64),
	`value` text NOT NULL,
	`note` text,
	CONSTRAINT `fk_theme_settings_release_id_theme_releases_id_fk` FOREIGN KEY (`release_id`) REFERENCES `theme_releases`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_theme_settings_token_name_design_tokens_name_fk` FOREIGN KEY (`token_name`) REFERENCES `design_tokens`(`name`),
	CONSTRAINT `fk_theme_settings_spec_part_spec_parts_name_fk` FOREIGN KEY (`spec_part`) REFERENCES `spec_parts`(`name`),
	CONSTRAINT `fk_theme_settings_property_css_properties_name_fk` FOREIGN KEY (`property`) REFERENCES `css_properties`(`name`),
	CONSTRAINT `fk_theme_settings_release_id_rule_id_theme_rules_release_id_id_fk` FOREIGN KEY (`release_id`,`rule_id`) REFERENCES `theme_rules`(`release_id`,`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_theme_settings_release_id_part_id_parts_release_id_id_fk` FOREIGN KEY (`release_id`,`part_id`) REFERENCES `parts`(`release_id`,`id`),
	CONSTRAINT "theme_settings_one_target" CHECK(("token_name" IS NOT NULL) + ("spec_part" IS NOT NULL) + ("part_id" IS NOT NULL) + ("parent_part" IS NOT NULL) + ("property" IS NOT NULL) = 1),
	CONSTRAINT "theme_settings_value_json" CHECK(json_valid("value"))
);
--> statement-breakpoint
INSERT INTO `__new_theme_settings`(`id`, `rule_id`, `token_name`, `spec_part`, `part_id`, `property`, `value`, `note`) SELECT `id`, `rule_id`, `token_name`, `spec_part`, `part_id`, `property`, `value`, `note` FROM `theme_settings`;--> statement-breakpoint
DROP TABLE `theme_settings`;--> statement-breakpoint
ALTER TABLE `__new_theme_settings` RENAME TO `theme_settings`;--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_id_property_unique` ON `theme_settings` (`id`,`property`);--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_themes` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`author` text(64),
	`created_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_themes`(`id`, `created_at`) SELECT `id`, `created_at` FROM `themes`;--> statement-breakpoint
DROP TABLE `themes`;--> statement-breakpoint
ALTER TABLE `__new_themes` RENAME TO `themes`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
DROP INDEX IF EXISTS `parts_theme_id_name_unique`;--> statement-breakpoint
DROP INDEX IF EXISTS `theme_rules_theme_id_shape_key_unique`;--> statement-breakpoint
DROP INDEX IF EXISTS `theme_rules_theme_id_id_unique`;--> statement-breakpoint
DROP INDEX IF EXISTS `theme_settings_theme_id_rule_id_idx`;--> statement-breakpoint
DROP INDEX IF EXISTS `theme_settings_part_id_idx`;--> statement-breakpoint
DROP INDEX IF EXISTS `theme_settings_theme_token_unique`;--> statement-breakpoint
DROP INDEX IF EXISTS `theme_settings_theme_part_unique`;--> statement-breakpoint
DROP INDEX IF EXISTS `theme_settings_theme_property_unique`;--> statement-breakpoint
DROP INDEX IF EXISTS `themes_parent_theme_id_idx`;--> statement-breakpoint
CREATE UNIQUE INDEX `enabled_themes_position_unique` ON `enabled_themes` (`position`);--> statement-breakpoint
CREATE UNIQUE INDEX `parts_release_id_name_unique` ON `parts` (`release_id`,`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_rules_release_id_shape_key_unique` ON `theme_rules` (`release_id`,`shape_key`);--> statement-breakpoint
CREATE INDEX `theme_rules_element_idx` ON `theme_rules` (`element`);--> statement-breakpoint
CREATE INDEX `theme_settings_release_id_rule_id_idx` ON `theme_settings` (`release_id`,`rule_id`);--> statement-breakpoint
CREATE INDEX `theme_settings_release_id_part_id_idx` ON `theme_settings` (`release_id`,`part_id`);--> statement-breakpoint
CREATE INDEX `theme_settings_token_name_idx` ON `theme_settings` (`token_name`);--> statement-breakpoint
CREATE INDEX `theme_settings_spec_part_idx` ON `theme_settings` (`spec_part`);--> statement-breakpoint
CREATE INDEX `theme_settings_property_idx` ON `theme_settings` (`property`);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_release_token_unique` ON `theme_settings` (`release_id`,`token_name`) WHERE ("theme_settings"."token_name" is not null);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_release_part_unique` ON `theme_settings` (`release_id`,`part_id`) WHERE ("theme_settings"."rule_id" is null);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_release_parent_part_unique` ON `theme_settings` (`release_id`,`parent_part`) WHERE ("theme_settings"."rule_id" is null);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_release_property_unique` ON `theme_settings` (`release_id`,`property`) WHERE ("theme_settings"."rule_id" is null);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_rule_spec_part_unique` ON `theme_settings` (`rule_id`,`spec_part`) WHERE ("theme_settings"."spec_part" is not null);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_rule_part_unique` ON `theme_settings` (`rule_id`,`part_id`) WHERE ("theme_settings"."part_id" is not null);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_rule_parent_part_unique` ON `theme_settings` (`rule_id`,`parent_part`) WHERE ("theme_settings"."parent_part" is not null);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_rule_property_unique` ON `theme_settings` (`rule_id`,`property`) WHERE ("theme_settings"."property" is not null);--> statement-breakpoint
CREATE INDEX `parent_made_property_shapes_property_idx` ON `parent_made_property_shapes` (`property`);--> statement-breakpoint
CREATE UNIQUE INDEX `setting_parent_part_reads_setting_id_part_name_unique` ON `setting_parent_part_reads` (`setting_id`,`part_name`);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_releases_theme_id_version_unique` ON `theme_releases` (`theme_id`,`version`);--> statement-breakpoint
CREATE INDEX `theme_releases_parent_theme_id_idx` ON `theme_releases` (`parent_theme_id`);--> statement-breakpoint
-- It changes the design's rows, so it ends as a design save (docs/database.md, "Migrations").
-- With the themes emptied it saves nothing, which is right: clearing the stamp would make the
-- running code rebuild from tables it can't read. The seed, run after the push, saves the design.
UPDATE `site_design` SET `made_from_version` = `version`, `version` = `version` + 1, `saved_from` = NULL, `stylesheet_stamp` = NULL
WHERE EXISTS (SELECT 1 FROM `themes`);
