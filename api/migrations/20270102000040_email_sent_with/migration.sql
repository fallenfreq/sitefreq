-- T-342: how the site sends email, its own mail account or its host's own email. SQLite adds a
-- required column only with a default, and every row so far is a mail account. The app always
-- writes the column, as the way is always chosen.
ALTER TABLE `email_settings` ADD `sent_with` text NOT NULL DEFAULT 'mailAccount';
