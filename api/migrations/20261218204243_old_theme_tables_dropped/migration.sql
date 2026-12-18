-- T-190's second migration, after the push that stopped reading them: the old theme tables and
-- the two columns nothing reads. Children first. Both columns are plain (no key, index or check),
-- so SQLite drops them in place and neither table is rebuilt.
DROP INDEX IF EXISTS `class_rule_classes_class_name_idx`;--> statement-breakpoint
DROP INDEX IF EXISTS `class_rules_theme_id_idx`;--> statement-breakpoint
DROP TABLE `class_rule_classes`;--> statement-breakpoint
DROP TABLE `class_rules`;--> statement-breakpoint
DROP TABLE `theme_tokens`;--> statement-breakpoint
ALTER TABLE `class_vocabulary` DROP COLUMN `pseudo`;--> statement-breakpoint
ALTER TABLE `themes` DROP COLUMN `is_root`;