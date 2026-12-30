-- T-316: an admin adds entries to the site's saved data, each with a type of its own (type, a JSON
-- Schema, none for the platform's), and a page records the paths of the data it uses (data_paths). Nothing
-- stored changes: there are no added entries yet, and no page uses any.
ALTER TABLE `site_pages` ADD `data_paths` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `site_data` ADD `type` text;