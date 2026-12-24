ALTER TABLE "problem_versions" ADD COLUMN "topics" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "problems" ADD COLUMN "topics" text[] DEFAULT '{}'::text[] NOT NULL;