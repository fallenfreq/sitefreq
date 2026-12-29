-- The checks' database's title and menu (client/e2e): a link, and a group of two, which the checks open
-- in the phone menu. A new site has neither row.
INSERT OR REPLACE INTO site_data (entry_id, value, version, saved_from) VALUES
	('siteTitle', '"Test site"', 1, '00000000-0000-4000-8000-000000000000'),
	('mainMenu', '[{"title":"A page in code","icon":"info","to":"/examples/code-page"},{"title":"Collections","icon":"dashboard","children":[{"title":"First","icon":"view_comfy","to":"/c/first"},{"title":"Second","icon":"view_comfy","to":"/c/second"}]}]', 1, '00000000-0000-4000-8000-000000000000');
