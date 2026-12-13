CREATE TABLE `collection_entries` (
	`collection_entry_id` integer PRIMARY KEY,
	`type` text(256) NOT NULL,
	`title` text(256) NOT NULL,
	`description` text NOT NULL,
	`image_url` text(256) NOT NULL,
	`link` text(256) NOT NULL,
	`content` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `collapse_thresholds` (
	`name` text(16) PRIMARY KEY NOT NULL,
	`value` text(32) NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `site_pages` (
	`page_id` integer PRIMARY KEY AUTOINCREMENT,
	`slug` text(256) NOT NULL,
	`name` text(256) DEFAULT '' NOT NULL,
	`image_url` text,
	`published` integer DEFAULT false NOT NULL,
	`content_json` text DEFAULT '{"type":"doc","content":[{"type":"paragraph"}]}' NOT NULL,
	`created_at` integer,
	`updated_at` integer,
	`version` integer DEFAULT 1 NOT NULL,
	`saved_from` text(36)
);
--> statement-breakpoint
CREATE TABLE `site_page_tags` (
	`page_id` integer NOT NULL,
	`tag_id` integer NOT NULL,
	CONSTRAINT `site_page_tags_pk` PRIMARY KEY(`page_id`, `tag_id`),
	CONSTRAINT `fk_site_page_tags_page_id_site_pages_page_id_fk` FOREIGN KEY (`page_id`) REFERENCES `site_pages`(`page_id`) ON DELETE CASCADE,
	CONSTRAINT `fk_site_page_tags_tag_id_site_tags_tag_id_fk` FOREIGN KEY (`tag_id`) REFERENCES `site_tags`(`tag_id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id_hash` text PRIMARY KEY NOT NULL,
	`subject` text NOT NULL,
	`provider_session_id` text,
	`name` text,
	`email` text,
	`roles` text NOT NULL,
	`auth_time` integer,
	`access_token` text NOT NULL,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer NOT NULL,
	`refresh_lease` text,
	`refresh_lease_until` integer,
	`checked_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `site_tags` (
	`tag_id` integer PRIMARY KEY AUTOINCREMENT,
	`name` text(256) NOT NULL,
	`slug` text(256) NOT NULL,
	`published` integer DEFAULT false NOT NULL,
	`created_at` integer,
	`updated_at` integer
);
--> statement-breakpoint
CREATE TABLE `class_rule_classes` (
	`rule_id` integer NOT NULL,
	`class_name` text(128) NOT NULL,
	CONSTRAINT `class_rule_classes_pk` PRIMARY KEY(`rule_id`, `class_name`),
	CONSTRAINT `fk_class_rule_classes_rule_id_class_rules_id_fk` FOREIGN KEY (`rule_id`) REFERENCES `class_rules`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_class_rule_classes_class_name_class_vocabulary_name_fk` FOREIGN KEY (`class_name`) REFERENCES `class_vocabulary`(`name`)
);
--> statement-breakpoint
CREATE TABLE `class_rules` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`theme_id` text(36) NOT NULL,
	`css_property` text(64) NOT NULL,
	`value` text(512) NOT NULL,
	`pseudo` text(64),
	`element_selector` text(64),
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_class_rules_theme_id_themes_id_fk` FOREIGN KEY (`theme_id`) REFERENCES `themes`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `class_vocabulary` (
	`name` text(128) PRIMARY KEY NOT NULL,
	`kind` text(32) NOT NULL,
	`pseudo` text(32),
	`cascade_order` integer DEFAULT 0 NOT NULL,
	`updated_at` integer
);
--> statement-breakpoint
CREATE TABLE `theme_tokens` (
	`theme_id` text(36) NOT NULL,
	`name` text(128) NOT NULL,
	`value` text(512) NOT NULL,
	`kind` text(32) NOT NULL,
	CONSTRAINT `theme_tokens_pk` PRIMARY KEY(`theme_id`, `name`),
	CONSTRAINT `fk_theme_tokens_theme_id_themes_id_fk` FOREIGN KEY (`theme_id`) REFERENCES `themes`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `themes` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`version` text(32) DEFAULT '1.0.0' NOT NULL,
	`name` text(256) NOT NULL,
	`activation_class` text(64),
	`is_root` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `site_pages_slug_unique` ON `site_pages` (`slug`);--> statement-breakpoint
CREATE UNIQUE INDEX `site_pages_saved_from_unique` ON `site_pages` (`saved_from`);--> statement-breakpoint
CREATE INDEX `page_tags_tag_id_idx` ON `site_page_tags` (`tag_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `site_tags_slug_unique` ON `site_tags` (`slug`);--> statement-breakpoint
CREATE INDEX `class_rule_classes_class_name_idx` ON `class_rule_classes` (`class_name`);--> statement-breakpoint
CREATE INDEX `class_rules_theme_id_idx` ON `class_rules` (`theme_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `themes_activation_class_unique` ON `themes` (`activation_class`);