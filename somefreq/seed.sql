-- Somefreq's own seed: the collections its menu links to (src/components/SomefreqNav.vue),
-- published and empty. One whose address is taken is left as it is: its name, its pages,
-- published or not. Somefreq's alone; the platform's seed (sitefreq-seed) doesn't know it.
--   local: pnpm seed:site:local
--   live:  pnpm seed:site:live
INSERT OR IGNORE INTO site_tags (name, slug, published, created_at, updated_at) VALUES
  ('Branding', 'branding', 1, unixepoch(), unixepoch()),
  ('Software Development', 'software-development', 1, unixepoch(), unixepoch());
