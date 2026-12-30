-- T-309: a page's old addresses, each moving for good to where its page is now.
CREATE TABLE `site_page_old_addresses` (
	`slug` text(256) PRIMARY KEY NOT NULL,
	`page_id` integer NOT NULL,
	CONSTRAINT `fk_site_page_old_addresses_page_id_site_pages_page_id_fk` FOREIGN KEY (`page_id`) REFERENCES `site_pages`(`page_id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `site_page_old_addresses_page_id_idx` ON `site_page_old_addresses` (`page_id`);