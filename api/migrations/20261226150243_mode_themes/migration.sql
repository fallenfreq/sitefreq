-- T-238: the light and the dark theme a site's pages are drawn in. A site with Dark on keeps it as its
-- dark theme, where it can be one, built on the main theme.
CREATE TABLE `mode_themes` (
	`mode` text PRIMARY KEY NOT NULL,
	`theme_id` text(36) NOT NULL,
	CONSTRAINT `fk_mode_themes_theme_id_enabled_themes_theme_id_fk` FOREIGN KEY (`theme_id`) REFERENCES `enabled_themes`(`theme_id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mode_themes_theme_id_unique` ON `mode_themes` (`theme_id`);--> statement-breakpoint
INSERT INTO `mode_themes` (`mode`, `theme_id`)
SELECT 'dark', `enabled_themes`.`theme_id` FROM `enabled_themes`
JOIN `theme_releases` ON `theme_releases`.`id` = `enabled_themes`.`release_id`
JOIN `themes` ON `themes`.`id` = `enabled_themes`.`theme_id`
JOIN `enabled_themes` AS `main` ON `main`.`position` = 0 AND `main`.`theme_id` = `themes`.`parent_theme_id`
WHERE `theme_releases`.`activation_class` = 'theme-dark';--> statement-breakpoint
-- It changes the design's rows, so it ends as a design save (docs/database.md, "Migrations").
UPDATE `site_design` SET `made_from_version` = `version`, `version` = `version` + 1, `saved_from` = NULL, `stylesheet_stamp` = NULL
WHERE EXISTS (SELECT 1 FROM `themes`);
