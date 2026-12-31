CREATE TABLE `email_mail_account` (
	`id` integer PRIMARY KEY,
	`server` text(253) NOT NULL,
	`port` integer NOT NULL,
	`user_name` text(254) NOT NULL,
	`password` text NOT NULL,
	CONSTRAINT "email_mail_account_one_row" CHECK("id" = 1)
);
--> statement-breakpoint
CREATE TABLE `email_people` (
	`kind` text(32) NOT NULL,
	`address` text(254) NOT NULL,
	CONSTRAINT `email_people_pk` PRIMARY KEY(`kind`, `address`)
);
--> statement-breakpoint
CREATE TABLE `email_settings` (
	`id` integer PRIMARY KEY,
	`is_on` integer NOT NULL,
	`from_name` text(100) NOT NULL,
	`from_address` text(254) NOT NULL,
	CONSTRAINT "email_settings_one_row" CHECK("id" = 1)
);
