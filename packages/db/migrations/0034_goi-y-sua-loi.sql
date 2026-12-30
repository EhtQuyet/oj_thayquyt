CREATE TABLE "submission_hints" (
	"submission_id" uuid NOT NULL,
	"step" integer NOT NULL,
	"source" text NOT NULL,
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "submission_hints_submission_id_step_pk" PRIMARY KEY("submission_id","step"),
	CONSTRAINT "submission_hints_step_check" CHECK ("submission_hints"."step" between 1 and 3),
	CONSTRAINT "submission_hints_source_check" CHECK ("submission_hints"."source" in ('ai', 'guide'))
);
--> statement-breakpoint
ALTER TABLE "submission_hints" ADD CONSTRAINT "submission_hints_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;