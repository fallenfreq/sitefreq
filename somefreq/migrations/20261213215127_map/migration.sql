CREATE TABLE `somefreq_map_markers` (
	`map_markers_id` integer PRIMARY KEY,
	`title` text(256) NOT NULL,
	`lat` real NOT NULL,
	`lng` real NOT NULL
);
--> statement-breakpoint
CREATE TABLE `somefreq_marker_tags` (
	`marker_id` integer NOT NULL,
	`tag_id` integer NOT NULL,
	CONSTRAINT `somefreq_marker_tags_pk` PRIMARY KEY(`marker_id`, `tag_id`),
	CONSTRAINT `fk_somefreq_marker_tags_marker_id_somefreq_map_markers_map_markers_id_fk` FOREIGN KEY (`marker_id`) REFERENCES `somefreq_map_markers`(`map_markers_id`) ON DELETE CASCADE,
	CONSTRAINT `fk_somefreq_marker_tags_tag_id_somefreq_tags_tag_id_fk` FOREIGN KEY (`tag_id`) REFERENCES `somefreq_tags`(`tag_id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `somefreq_tags` (
	`tag_id` integer PRIMARY KEY,
	`name` text(128) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `somefreq_marker_tags_tag_id_idx` ON `somefreq_marker_tags` (`tag_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `somefreq_tags_name_unique` ON `somefreq_tags` (`name`);