ALTER TABLE "problem_versions" ADD COLUMN "checker_json" jsonb DEFAULT '{"mode":"exact","digits":6}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "problem_versions" ADD COLUMN "solution_json" jsonb DEFAULT '{"text":"","cpp17":"","python3":""}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "problems" ADD COLUMN "checker_json" jsonb DEFAULT '{"mode":"exact","digits":6}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "problems" ADD COLUMN "solution_json" jsonb DEFAULT '{"text":"","cpp17":"","python3":""}'::jsonb NOT NULL;