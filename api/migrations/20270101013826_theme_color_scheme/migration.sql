-- T-343: a theme says whether it's light or dark. SQLite adds a required column only with a
-- default, so every release already stored is light, then dark where its theme is the site's dark
-- theme or Sitefreq's Dark. The app always writes the column from the theme's file.
ALTER TABLE `theme_releases` ADD `color_scheme` text NOT NULL DEFAULT 'light';--> statement-breakpoint
UPDATE `theme_releases` SET `color_scheme` = 'dark'
WHERE `theme_id` IN (SELECT `theme_id` FROM `mode_themes` WHERE `mode` = 'dark')
	OR `theme_id` = '01000000-0000-7000-8000-000000000001';--> statement-breakpoint
-- It ends as a design save (docs/database.md, "Migrations"). A new site has no themes, and its
-- record stays where every new site's starts.
UPDATE `site_design` SET `made_from_version` = `version`, `version` = `version` + 1, `saved_from` = NULL, `stylesheet_stamp` = NULL
WHERE EXISTS (SELECT 1 FROM `themes`);
