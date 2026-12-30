-- T-300: every site has a page frame of its own from the start, the default: the platform's nav, the
-- page's place and the platform's footer, by their blocks' ids (client/src/pageFrames/frames.ts, whose
-- test checks this is the same). A page as any other, to edit, rename or replace. A site that has a
-- default already keeps it, and so does one with a page at this address.
INSERT OR IGNORE INTO `site_pages` (`slug`, `name`, `published`, `is_frame`, `is_default_frame`, `content_json`, `created_at`, `updated_at`)
SELECT 'main-frame', 'Main frame', 0, 1, 1, '{"type":"doc","content":[{"type":"4b8e6d13-0f7a-4c52-9e31-a6d85c2f7b04"},{"type":"7d1f4c0e-52a9-4b3d-8f16-c9a0e7b25d34"},{"type":"e90c3a7f-6b24-4d18-8a5e-1f3d9b7c0e62","attrs":{"class":"sl-bleed"}}]}', unixepoch(), unixepoch()
WHERE NOT EXISTS (SELECT 1 FROM `site_pages` WHERE `is_default_frame` = 1);
