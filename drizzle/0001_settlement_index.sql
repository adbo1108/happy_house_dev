DROP INDEX `ledger_system_rule_uq`;--> statement-breakpoint
CREATE INDEX `ledger_tournament_idx` ON `ledger_entries` (`tournament_id`);