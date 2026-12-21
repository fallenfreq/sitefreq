-- T-206: what the stored stylesheet's build warned about, and why the build for a release stopped.
-- Both start blank: no warnings stored yet, and no build stopped. Neither changes the design.
ALTER TABLE `site_design` ADD `stylesheet_warnings` text;--> statement-breakpoint
ALTER TABLE `site_design` ADD `build_stop` text;