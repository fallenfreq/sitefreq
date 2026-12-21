-- T-206: a theme states the Sitefreq versions it works on, as its file's engines.sitefreq. SQLite
-- adds a required column only with a default: the themes already stored were made on 1.0.0 or
-- before, so they get >=1.0.0. The app always writes the column from the theme's file.
ALTER TABLE `themes` ADD `sitefreq_range` text(32) NOT NULL DEFAULT '>=1.0.0';--> statement-breakpoint
-- Where it changed a theme's row, it ends as a design save (docs/database.md, "Migrations"). A new
-- site has none, and its record stays where every new site's starts.
UPDATE `site_design` SET `made_from_version` = `version`, `version` = `version` + 1, `saved_from` = NULL, `stylesheet_stamp` = NULL
WHERE EXISTS (SELECT 1 FROM `themes`);
