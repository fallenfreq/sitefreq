-- T-016: the classes for coming and going.
INSERT OR IGNORE INTO `class_vocabulary` (`name`) VALUES
('sf-is-entering'),
('sf-is-leaving');
--> statement-breakpoint
-- T-016: the fade length is now the base all motion is worked out from, under its new name. Stored
-- themes take the new name, so a site keeps its fades without republishing. The old name's row
-- stays, as migrations remove no names (older theme files stay installable).
INSERT OR IGNORE INTO `design_tokens` (`name`) VALUES
('--sf-motion_duration');
--> statement-breakpoint
UPDATE `theme_settings` SET `token_name` = '--sf-motion_duration' WHERE `token_name` = '--sf-fade_duration';
--> statement-breakpoint
UPDATE `setting_token_reads` SET `token_name` = '--sf-motion_duration' WHERE `token_name` = '--sf-fade_duration';
--> statement-breakpoint
-- It changed themes' rows, so it ends as a design save (docs/database.md, "Migrations").
UPDATE `site_design` SET `made_from_version` = `version`, `version` = `version` + 1, `saved_from` = NULL, `stylesheet_stamp` = NULL
WHERE EXISTS (SELECT 1 FROM `themes`);
