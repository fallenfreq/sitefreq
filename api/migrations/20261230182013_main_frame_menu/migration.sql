-- T-003: the page frame every site starts with (…_main_frame) says where its nav's links are from, the main
-- menu, which it showed anyway. Only one nobody has changed: any other is the site's own.
UPDATE `site_pages`
SET `content_json` = '{"type":"doc","content":[{"type":"4b8e6d13-0f7a-4c52-9e31-a6d85c2f7b04","attrs":{"menu":"{{mainMenu}}"}},{"type":"7d1f4c0e-52a9-4b3d-8f16-c9a0e7b25d34"},{"type":"e90c3a7f-6b24-4d18-8a5e-1f3d9b7c0e62","attrs":{"class":"sl-bleed"}}]}'
WHERE `content_json` = '{"type":"doc","content":[{"type":"4b8e6d13-0f7a-4c52-9e31-a6d85c2f7b04"},{"type":"7d1f4c0e-52a9-4b3d-8f16-c9a0e7b25d34"},{"type":"e90c3a7f-6b24-4d18-8a5e-1f3d9b7c0e62","attrs":{"class":"sl-bleed"}}]}';
