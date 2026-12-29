ALTER TABLE `theme_rules` ADD `in_any_state` integer DEFAULT false NOT NULL;
--> statement-breakpoint
-- T-174: the fade length's name.
INSERT OR IGNORE INTO `design_tokens` (`name`) VALUES
('--sf-fade_duration');
