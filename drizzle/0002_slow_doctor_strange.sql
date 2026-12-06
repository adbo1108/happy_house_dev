ALTER TABLE `tournament_entries` ADD `status` text DEFAULT 'approved' NOT NULL;--> statement-breakpoint
ALTER TABLE `tournament_entries` ADD `reported_at` integer;--> statement-breakpoint
ALTER TABLE `tournament_entries` ADD `reviewed_by` integer REFERENCES users(id);--> statement-breakpoint
ALTER TABLE `tournament_entries` ADD `reviewed_at` integer;--> statement-breakpoint
ALTER TABLE `tournament_entries` ADD `review_note` text;--> statement-breakpoint
CREATE INDEX `tournament_entries_status_idx` ON `tournament_entries` (`status`);--> statement-breakpoint
ALTER TABLE `tournaments` ADD `status` text DEFAULT 'open' NOT NULL;--> statement-breakpoint
ALTER TABLE `tournaments` ADD `join_code` text;--> statement-breakpoint
CREATE UNIQUE INDEX `tournaments_join_code_uq` ON `tournaments` (`join_code`);