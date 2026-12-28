-- T-297: Sitefreq's versions restart at 0.1.0, so each stored release's range is restated in the new
-- numbers, its contents the same. One made on 4.0.0 or later (then the last change for themes) was
-- made on what is now 0.1.0. One made earlier was made before that change, as it still is: 0.0.0.
UPDATE `theme_releases`
SET `sitefreq_range` = CASE
	WHEN CAST(substr(`sitefreq_range`, 3, instr(substr(`sitefreq_range`, 3), '.') - 1) AS INTEGER) >= 4
	THEN '>=0.1.0'
	ELSE '>=0.0.0'
END
WHERE `sitefreq_range` NOT LIKE '>=0.%';--> statement-breakpoint
-- It ends as a design save (docs/database.md, "Migrations"). A new site has no themes, and its
-- record stays where every new site's starts.
UPDATE `site_design` SET `made_from_version` = `version`, `version` = `version` + 1, `saved_from` = NULL, `stylesheet_stamp` = NULL
WHERE EXISTS (SELECT 1 FROM `themes`);
