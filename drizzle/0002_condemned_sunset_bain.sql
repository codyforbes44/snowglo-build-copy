CREATE TABLE `access_events` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text NOT NULL,
	`actor_name` text NOT NULL,
	`target_name` text NOT NULL,
	`action` text NOT NULL,
	`detail` text NOT NULL,
	`occurred_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `access_events_occurred_at_idx` ON `access_events` (`occurred_at`);--> statement-breakpoint
CREATE TABLE `community_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`require_approval` integer DEFAULT 0 NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `members` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`role` text DEFAULT 'resident' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`joined_at` text NOT NULL,
	`last_seen` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `site_owner` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `site_owner_user_id_unique` ON `site_owner` (`user_id`);--> statement-breakpoint
ALTER TABLE `creations` ADD `owner_id` text;