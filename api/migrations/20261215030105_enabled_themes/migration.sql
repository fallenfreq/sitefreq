CREATE TABLE `enabled_themes` (
	`theme_id` text(36) PRIMARY KEY NOT NULL,
	`position` integer NOT NULL,
	CONSTRAINT `fk_enabled_themes_theme_id_themes_id_fk` FOREIGN KEY (`theme_id`) REFERENCES `themes`(`id`)
);
--> statement-breakpoint
DROP INDEX IF EXISTS `themes_activation_class_unique`;--> statement-breakpoint
CREATE UNIQUE INDEX `enabled_themes_position_unique` ON `enabled_themes` (`position`);--> statement-breakpoint
-- Every installed theme stays on, in the order the stylesheet wrote them before this list:
-- the flagged root theme first, then by name. The id only settles names that tie.
INSERT INTO `enabled_themes` (`theme_id`, `position`)
SELECT `id`, ROW_NUMBER() OVER (ORDER BY `is_root` DESC, `name`, `id`) - 1 FROM `themes`;
