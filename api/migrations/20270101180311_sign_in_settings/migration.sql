CREATE TABLE `sign_in_settings` (
	`id` integer PRIMARY KEY,
	`settings` text,
	`setup_lease` text,
	`setup_lease_until` integer,
	CONSTRAINT "sign_in_settings_one_row" CHECK("id" = 1)
);
