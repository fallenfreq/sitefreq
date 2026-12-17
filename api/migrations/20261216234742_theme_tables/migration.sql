-- T-190's first migration: the theme tables T-185 settled, beside the old ones, which the running
-- code still reads. The second migration, after the push that stops reading them, drops
-- theme_tokens, class_rules, class_rule_classes, themes.is_root and class_vocabulary.pseudo.
-- NOT NULL on each text key is added by hand (docs/database.md, "Migrations").
CREATE TABLE `class_pseudo_classes` (
	`class_name` text(128) PRIMARY KEY NOT NULL,
	`pseudo` text(32) NOT NULL,
	CONSTRAINT `fk_class_pseudo_classes_class_name_class_vocabulary_name_fk` FOREIGN KEY (`class_name`) REFERENCES `class_vocabulary`(`name`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `css_properties` (
	`name` text(64) PRIMARY KEY NOT NULL,
	`place` text NOT NULL,
	`passes_down` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `design_tokens` (
	`name` text(128) PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE `made_property_shapes` (
	`setting_id` text(36) NOT NULL,
	`property` text(64) NOT NULL,
	`rule_id` text(36) NOT NULL,
	CONSTRAINT `made_property_shapes_pk` PRIMARY KEY(`setting_id`, `rule_id`),
	CONSTRAINT `fk_made_property_shapes_rule_id_theme_rules_id_fk` FOREIGN KEY (`rule_id`) REFERENCES `theme_rules`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_made_property_shapes_setting_id_property_theme_settings_id_property_fk` FOREIGN KEY (`setting_id`,`property`) REFERENCES `theme_settings`(`id`,`property`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `parts` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`theme_id` text(36) NOT NULL,
	`name` text(128) NOT NULL,
	`label` text(128) NOT NULL,
	`value_type` text(256) NOT NULL,
	`passes_down` integer NOT NULL,
	`worked_out` integer NOT NULL,
	`note` text,
	CONSTRAINT `fk_parts_theme_id_themes_id_fk` FOREIGN KEY (`theme_id`) REFERENCES `themes`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `setting_part_reads` (
	`setting_id` text(36) NOT NULL,
	`number` integer NOT NULL,
	`part_id` text(36) NOT NULL,
	CONSTRAINT `setting_part_reads_pk` PRIMARY KEY(`setting_id`, `number`),
	CONSTRAINT `fk_setting_part_reads_setting_id_theme_settings_id_fk` FOREIGN KEY (`setting_id`) REFERENCES `theme_settings`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_setting_part_reads_part_id_parts_id_fk` FOREIGN KEY (`part_id`) REFERENCES `parts`(`id`)
);
--> statement-breakpoint
CREATE TABLE `setting_spec_part_reads` (
	`setting_id` text(36) NOT NULL,
	`number` integer NOT NULL,
	`spec_part` text(128) NOT NULL,
	CONSTRAINT `setting_spec_part_reads_pk` PRIMARY KEY(`setting_id`, `number`),
	CONSTRAINT `fk_setting_spec_part_reads_setting_id_theme_settings_id_fk` FOREIGN KEY (`setting_id`) REFERENCES `theme_settings`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_setting_spec_part_reads_spec_part_spec_parts_name_fk` FOREIGN KEY (`spec_part`) REFERENCES `spec_parts`(`name`)
);
--> statement-breakpoint
CREATE TABLE `setting_token_reads` (
	`setting_id` text(36) NOT NULL,
	`number` integer NOT NULL,
	`token_name` text(128) NOT NULL,
	CONSTRAINT `setting_token_reads_pk` PRIMARY KEY(`setting_id`, `number`),
	CONSTRAINT `fk_setting_token_reads_setting_id_theme_settings_id_fk` FOREIGN KEY (`setting_id`) REFERENCES `theme_settings`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_setting_token_reads_token_name_design_tokens_name_fk` FOREIGN KEY (`token_name`) REFERENCES `design_tokens`(`name`)
);
--> statement-breakpoint
CREATE TABLE `spec_parts` (
	`name` text(128) PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE `theme_elements` (
	`name` text(64) PRIMARY KEY NOT NULL,
	`must_wear_sf` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `theme_rule_classes` (
	`rule_id` text(36) NOT NULL,
	`worn_by` text NOT NULL,
	`class_name` text(128) NOT NULL,
	CONSTRAINT `theme_rule_classes_pk` PRIMARY KEY(`rule_id`, `worn_by`, `class_name`),
	CONSTRAINT `fk_theme_rule_classes_rule_id_theme_rules_id_fk` FOREIGN KEY (`rule_id`) REFERENCES `theme_rules`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_theme_rule_classes_class_name_class_vocabulary_name_fk` FOREIGN KEY (`class_name`) REFERENCES `class_vocabulary`(`name`)
);
--> statement-breakpoint
CREATE TABLE `theme_rules` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`theme_id` text(36) NOT NULL,
	`element` text(64),
	`decoration` text,
	`keyboard_focus` integer NOT NULL,
	`relation` text,
	`shape_key` text(2048) NOT NULL,
	`note` text,
	CONSTRAINT `fk_theme_rules_theme_id_themes_id_fk` FOREIGN KEY (`theme_id`) REFERENCES `themes`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_theme_rules_element_theme_elements_name_fk` FOREIGN KEY (`element`) REFERENCES `theme_elements`(`name`)
);
--> statement-breakpoint
CREATE TABLE `theme_settings` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`theme_id` text(36) NOT NULL,
	`rule_id` text(36),
	`token_name` text(128),
	`spec_part` text(128),
	`part_id` text(36),
	`property` text(64),
	`value` text NOT NULL,
	`note` text,
	CONSTRAINT `fk_theme_settings_theme_id_themes_id_fk` FOREIGN KEY (`theme_id`) REFERENCES `themes`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_theme_settings_token_name_design_tokens_name_fk` FOREIGN KEY (`token_name`) REFERENCES `design_tokens`(`name`),
	CONSTRAINT `fk_theme_settings_spec_part_spec_parts_name_fk` FOREIGN KEY (`spec_part`) REFERENCES `spec_parts`(`name`),
	CONSTRAINT `fk_theme_settings_part_id_parts_id_fk` FOREIGN KEY (`part_id`) REFERENCES `parts`(`id`),
	CONSTRAINT `fk_theme_settings_property_css_properties_name_fk` FOREIGN KEY (`property`) REFERENCES `css_properties`(`name`),
	CONSTRAINT `fk_theme_settings_theme_id_rule_id_theme_rules_theme_id_id_fk` FOREIGN KEY (`theme_id`,`rule_id`) REFERENCES `theme_rules`(`theme_id`,`id`) ON DELETE CASCADE,
	CONSTRAINT "theme_settings_one_target" CHECK(("token_name" IS NOT NULL) + ("spec_part" IS NOT NULL) + ("part_id" IS NOT NULL) + ("property" IS NOT NULL) = 1),
	CONSTRAINT "theme_settings_value_json" CHECK(json_valid("value"))
);
--> statement-breakpoint
ALTER TABLE `themes` ADD `parent_theme_id` text(36) REFERENCES themes(id);--> statement-breakpoint
ALTER TABLE `themes` ADD `note` text;--> statement-breakpoint
CREATE UNIQUE INDEX `made_property_shapes_rule_id_property_unique` ON `made_property_shapes` (`rule_id`,`property`);--> statement-breakpoint
CREATE INDEX `made_property_shapes_setting_id_property_idx` ON `made_property_shapes` (`setting_id`,`property`);--> statement-breakpoint
CREATE UNIQUE INDEX `parts_theme_id_name_unique` ON `parts` (`theme_id`,`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `setting_part_reads_setting_id_part_id_unique` ON `setting_part_reads` (`setting_id`,`part_id`);--> statement-breakpoint
CREATE INDEX `setting_part_reads_part_id_idx` ON `setting_part_reads` (`part_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `setting_spec_part_reads_setting_id_spec_part_unique` ON `setting_spec_part_reads` (`setting_id`,`spec_part`);--> statement-breakpoint
CREATE INDEX `setting_spec_part_reads_spec_part_idx` ON `setting_spec_part_reads` (`spec_part`);--> statement-breakpoint
CREATE UNIQUE INDEX `setting_token_reads_setting_id_token_name_unique` ON `setting_token_reads` (`setting_id`,`token_name`);--> statement-breakpoint
CREATE INDEX `setting_token_reads_token_name_idx` ON `setting_token_reads` (`token_name`);--> statement-breakpoint
CREATE INDEX `theme_rule_classes_class_name_idx` ON `theme_rule_classes` (`class_name`);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_rules_theme_id_shape_key_unique` ON `theme_rules` (`theme_id`,`shape_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_rules_theme_id_id_unique` ON `theme_rules` (`theme_id`,`id`);--> statement-breakpoint
CREATE INDEX `theme_rules_element_idx` ON `theme_rules` (`element`);--> statement-breakpoint
CREATE INDEX `theme_settings_theme_id_rule_id_idx` ON `theme_settings` (`theme_id`,`rule_id`);--> statement-breakpoint
CREATE INDEX `theme_settings_token_name_idx` ON `theme_settings` (`token_name`);--> statement-breakpoint
CREATE INDEX `theme_settings_spec_part_idx` ON `theme_settings` (`spec_part`);--> statement-breakpoint
CREATE INDEX `theme_settings_part_id_idx` ON `theme_settings` (`part_id`);--> statement-breakpoint
CREATE INDEX `theme_settings_property_idx` ON `theme_settings` (`property`);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_theme_token_unique` ON `theme_settings` (`theme_id`,`token_name`) WHERE ("theme_settings"."token_name" is not null);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_theme_part_unique` ON `theme_settings` (`theme_id`,`part_id`) WHERE ("theme_settings"."rule_id" is null);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_theme_property_unique` ON `theme_settings` (`theme_id`,`property`) WHERE ("theme_settings"."rule_id" is null);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_rule_spec_part_unique` ON `theme_settings` (`rule_id`,`spec_part`) WHERE ("theme_settings"."spec_part" is not null);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_rule_part_unique` ON `theme_settings` (`rule_id`,`part_id`) WHERE ("theme_settings"."part_id" is not null);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_rule_property_unique` ON `theme_settings` (`rule_id`,`property`) WHERE ("theme_settings"."property" is not null);--> statement-breakpoint
CREATE UNIQUE INDEX `theme_settings_id_property_unique` ON `theme_settings` (`id`,`property`);--> statement-breakpoint
CREATE INDEX `themes_parent_theme_id_idx` ON `themes` (`parent_theme_id`);