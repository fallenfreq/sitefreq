CREATE TABLE `site_page_pictures` (
	`page_id` integer NOT NULL,
	`picture_id` text(36) NOT NULL,
	CONSTRAINT `site_page_pictures_pk` PRIMARY KEY(`page_id`, `picture_id`),
	CONSTRAINT `fk_site_page_pictures_page_id_site_pages_page_id_fk` FOREIGN KEY (`page_id`) REFERENCES `site_pages`(`page_id`) ON DELETE CASCADE,
	CONSTRAINT `fk_site_page_pictures_picture_id_site_pictures_picture_id_fk` FOREIGN KEY (`picture_id`) REFERENCES `site_pictures`(`picture_id`) ON DELETE RESTRICT
);
--> statement-breakpoint
CREATE TABLE `site_pictures` (
	`picture_id` text(36) PRIMARY KEY NOT NULL,
	`name` text(256) NOT NULL,
	`description` text(1000) DEFAULT '' NOT NULL,
	`content_type` text NOT NULL,
	`bytes` integer NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `page_pictures_picture_id_idx` ON `site_page_pictures` (`picture_id`);