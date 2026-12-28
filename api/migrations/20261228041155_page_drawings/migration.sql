-- T-279: pages and collections drawn ahead of time, each cut into a frame and a part, and why one
-- has no drawing. A text key gets NOT NULL by hand (docs/database.md, "Migrations").
CREATE TABLE `site_frames` (
	`frame_key` text(64) PRIMARY KEY NOT NULL,
	`html` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `collection_drawing_refusals` (
	`tag_id` integer PRIMARY KEY,
	`reason` text NOT NULL,
	`why` text NOT NULL,
	`fingerprint` text(64) NOT NULL,
	`release_stamp` text NOT NULL,
	`published_themes` text NOT NULL,
	CONSTRAINT `fk_collection_drawing_refusals_tag_id_site_tags_tag_id_fk` FOREIGN KEY (`tag_id`) REFERENCES `site_tags`(`tag_id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `collection_drawings` (
	`tag_id` integer PRIMARY KEY,
	`frame_key` text(64) NOT NULL,
	`part` text NOT NULL,
	`fingerprint` text(64) NOT NULL,
	`release_stamp` text NOT NULL,
	`published_themes` text NOT NULL,
	CONSTRAINT `fk_collection_drawings_tag_id_site_tags_tag_id_fk` FOREIGN KEY (`tag_id`) REFERENCES `site_tags`(`tag_id`) ON DELETE CASCADE,
	CONSTRAINT `fk_collection_drawings_frame_key_site_frames_frame_key_fk` FOREIGN KEY (`frame_key`) REFERENCES `site_frames`(`frame_key`)
);
--> statement-breakpoint
CREATE TABLE `page_drawing_refusals` (
	`page_id` integer PRIMARY KEY,
	`reason` text NOT NULL,
	`why` text NOT NULL,
	`version` integer NOT NULL,
	`slug` text(256) NOT NULL,
	`name` text(256) NOT NULL,
	`image_url` text,
	`release_stamp` text NOT NULL,
	`published_themes` text NOT NULL,
	CONSTRAINT `fk_page_drawing_refusals_page_id_site_pages_page_id_fk` FOREIGN KEY (`page_id`) REFERENCES `site_pages`(`page_id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `page_drawings` (
	`page_id` integer PRIMARY KEY,
	`frame_key` text(64) NOT NULL,
	`part` text NOT NULL,
	`version` integer NOT NULL,
	`slug` text(256) NOT NULL,
	`name` text(256) NOT NULL,
	`image_url` text,
	`release_stamp` text NOT NULL,
	`published_themes` text NOT NULL,
	CONSTRAINT `fk_page_drawings_page_id_site_pages_page_id_fk` FOREIGN KEY (`page_id`) REFERENCES `site_pages`(`page_id`) ON DELETE CASCADE,
	CONSTRAINT `fk_page_drawings_frame_key_site_frames_frame_key_fk` FOREIGN KEY (`frame_key`) REFERENCES `site_frames`(`frame_key`)
);
--> statement-breakpoint
CREATE INDEX `collection_drawings_frame_key_idx` ON `collection_drawings` (`frame_key`);--> statement-breakpoint
CREATE INDEX `page_drawings_frame_key_idx` ON `page_drawings` (`frame_key`);