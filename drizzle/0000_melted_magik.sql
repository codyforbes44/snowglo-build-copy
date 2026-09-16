CREATE TABLE `creations` (
	`id` text PRIMARY KEY NOT NULL,
	`plot` integer NOT NULL,
	`name` text NOT NULL,
	`creator` text NOT NULL,
	`kind` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `creations_plot_unique` ON `creations` (`plot`);