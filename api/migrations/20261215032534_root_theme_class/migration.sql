-- Root, the main theme, gets a class like every other theme, so a section can wear it inside
-- another theme. Only where it has none: a site that gave it one keeps it.
UPDATE `themes` SET `activation_class` = 'theme-root'
WHERE `id` = '01000000-0000-7000-8000-000000000000' AND `activation_class` IS NULL;
