-- T-306: a drawing's part is kept in the site's drawing storage, which its row names (part_key)
-- in place of holding it (part). Drawings stored before have no copy there, so they go, and the
-- frames only they had: the next admin visit draws every page and collection again. Refusals stay,
-- as they hold no part.
DELETE FROM `page_drawings`;--> statement-breakpoint
DELETE FROM `collection_drawings`;--> statement-breakpoint
DELETE FROM `site_frames`;--> statement-breakpoint
ALTER TABLE `collection_drawings` RENAME COLUMN `part` TO `part_key`;--> statement-breakpoint
ALTER TABLE `page_drawings` RENAME COLUMN `part` TO `part_key`;
