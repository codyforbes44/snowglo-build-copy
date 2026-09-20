-- Founder Pass entitlements (Phase 4b) + product telemetry (Phase 4a).
-- NOTE: D1 has no IF NOT EXISTS on ADD COLUMN; this migration must be applied
-- exactly once, tracked like the existing pipeline's applied migrations.
ALTER TABLE `members` ADD `founder_pass` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `members` ADD `founder_pass_at` text;
--> statement-breakpoint
CREATE TABLE `founder_pass_ledger` (
	`id` text PRIMARY KEY NOT NULL,
	`stripe_session_id` text NOT NULL UNIQUE,
	`member_id` text NOT NULL,
	`email` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`currency` text NOT NULL DEFAULT 'usd',
	`purchased_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `founder_pass_ledger_member_idx` ON `founder_pass_ledger` (`member_id`);
--> statement-breakpoint
CREATE TABLE `analytics_events` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`actor_id` text,
	`event` text NOT NULL,
	`payload` text NOT NULL,
	`occurred_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `analytics_events_event_time_idx` ON `analytics_events` (`event`, `occurred_at`);--> statement-breakpoint
CREATE INDEX `analytics_events_session_idx` ON `analytics_events` (`session_id`);
