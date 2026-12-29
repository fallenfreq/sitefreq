CREATE TABLE `site_data` (
	`entry_id` text(64) PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`version` integer NOT NULL,
	`saved_from` text(36) NOT NULL
);
--> statement-breakpoint
ALTER TABLE `collection_drawing_refusals` ADD `site_data_fingerprint` text(64) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `collection_drawings` ADD `site_data_fingerprint` text(64) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `page_drawing_refusals` ADD `site_data_fingerprint` text(64) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `page_drawings` ADD `site_data_fingerprint` text(64) DEFAULT '' NOT NULL;