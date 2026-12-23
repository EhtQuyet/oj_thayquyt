ALTER TABLE "submissions" ADD COLUMN "queued_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "submissions" SET "queued_at" = "submitted_at";
