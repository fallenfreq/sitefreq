-- The design record's one row, and its guards, written by hand as drizzle-kit makes no triggers.
--
-- Every design save is one batch that updates the record first. The trigger refuses the update
-- unless the save was made from the version the design is at (nobody saved since), or this tab
-- saved last and the save makes a higher version (its own saves whose answer was lost), as the
-- page save's rule in the pages router. A refused update stops the batch, and D1 drops the whole
-- batch: a statement matching nothing wouldn't, so the rule can't be a WHERE.
--
-- The trigger runs only on a row the update finds, so the row is made here and kept: the table
-- allows only this one, and the second trigger refuses deleting it.
--
-- The condition is never NULL, which would let the save through: the tab is compared with IS, and
-- a save with no tab (a command's) is taken only from the version the design is at.
--
-- BEGIN and END are in capitals: live D1 is reported to refuse a trigger written otherwise.
INSERT INTO `site_design` (`id`, `version`) VALUES (1, 1);
--> statement-breakpoint
CREATE TRIGGER `site_design_saves_in_order`
BEFORE UPDATE ON `site_design`
WHEN NOT (
	NEW.`made_from_version` = OLD.`version`
	OR (
		NEW.`saved_from` IS NOT NULL
		AND NEW.`saved_from` IS OLD.`saved_from`
		AND NEW.`version` > OLD.`version`
	)
)
BEGIN
	SELECT RAISE(ABORT, 'The design was saved somewhere else after you opened it');
END;
--> statement-breakpoint
CREATE TRIGGER `site_design_kept`
BEFORE DELETE ON `site_design`
BEGIN
	SELECT RAISE(ABORT, 'The design record is never deleted');
END;
