-- T-300: a page can be a page frame, which other pages are shown in: marked by each save (is_frame),
-- chosen by a page (frame_id) or the default for the rest (is_default_frame). A drawing records the
-- frame it was drawn in. Nothing stored changes: no page is a frame yet, and each is in the
-- platform's own.
ALTER TABLE `collection_drawing_refusals` ADD `frame_page_id` integer;--> statement-breakpoint
ALTER TABLE `collection_drawing_refusals` ADD `frame_version` integer;--> statement-breakpoint
ALTER TABLE `collection_drawings` ADD `frame_page_id` integer;--> statement-breakpoint
ALTER TABLE `collection_drawings` ADD `frame_version` integer;--> statement-breakpoint
ALTER TABLE `page_drawing_refusals` ADD `frame_page_id` integer;--> statement-breakpoint
ALTER TABLE `page_drawing_refusals` ADD `frame_version` integer;--> statement-breakpoint
ALTER TABLE `page_drawings` ADD `frame_page_id` integer;--> statement-breakpoint
ALTER TABLE `page_drawings` ADD `frame_version` integer;--> statement-breakpoint
ALTER TABLE `site_pages` ADD `is_frame` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `site_pages` ADD `frame_id` integer REFERENCES site_pages(page_id) ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE `site_pages` ADD `is_default_frame` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX `site_pages_frame_id_idx` ON `site_pages` (`frame_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `site_pages_default_frame_unique` ON `site_pages` (`is_default_frame`) WHERE "site_pages"."is_default_frame" = 1;