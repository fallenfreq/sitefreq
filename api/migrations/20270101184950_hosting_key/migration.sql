CREATE TABLE `hosting_key` (
	`id` integer PRIMARY KEY,
	`sealed` text NOT NULL,
	CONSTRAINT "hosting_key_one_row" CHECK("id" = 1)
);
