CREATE TABLE `site_design` (
	`id` integer PRIMARY KEY,
	`version` integer DEFAULT 1 NOT NULL,
	`saved_from` text(36),
	`made_from_version` integer DEFAULT 0 NOT NULL,
	`stylesheet_stamp` text,
	`stylesheet_hash` text,
	CONSTRAINT "site_design_one_row" CHECK("id" = 1)
);
--> statement-breakpoint
CREATE TABLE `stylesheet_pieces` (
	`position` integer PRIMARY KEY,
	`css` text NOT NULL,
	CONSTRAINT "stylesheet_pieces_size" CHECK(length(CAST("css" AS BLOB)) <= 50000)
);
