CREATE TABLE "paper_problems" (
	"paper_id" uuid NOT NULL,
	"problem_id" uuid NOT NULL,
	"points" integer NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "paper_problems_paper_id_problem_id_pk" PRIMARY KEY("paper_id","problem_id")
);
--> statement-breakpoint
CREATE TABLE "papers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"year" integer NOT NULL,
	"place" text DEFAULT '' NOT NULL,
	"duration_minutes" integer DEFAULT 150 NOT NULL,
	"instructions" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "papers_kind_check" CHECK ("papers"."kind" in ('thcs', 'chuyen', 'thpt', 'quocgia', 'tre', 'olympic', 'khac')),
	CONSTRAINT "papers_status_check" CHECK ("papers"."status" in ('draft', 'published')),
	CONSTRAINT "papers_duration_check" CHECK ("papers"."duration_minutes" > 0)
);
--> statement-breakpoint
CREATE TABLE "trials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"paper_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deadline_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"problems_json" jsonb NOT NULL,
	CONSTRAINT "trials_time_check" CHECK ("trials"."deadline_at" > "trials"."started_at")
);
--> statement-breakpoint
ALTER TABLE "submissions" DROP CONSTRAINT "submissions_context_check";--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "trial_id" uuid;--> statement-breakpoint
ALTER TABLE "paper_problems" ADD CONSTRAINT "paper_problems_paper_id_papers_id_fk" FOREIGN KEY ("paper_id") REFERENCES "public"."papers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paper_problems" ADD CONSTRAINT "paper_problems_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "papers" ADD CONSTRAINT "papers_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trials" ADD CONSTRAINT "trials_paper_id_papers_id_fk" FOREIGN KEY ("paper_id") REFERENCES "public"."papers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trials" ADD CONSTRAINT "trials_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "paper_problems_problem_id_index" ON "paper_problems" USING btree ("problem_id");--> statement-breakpoint
CREATE INDEX "papers_year_index" ON "papers" USING btree ("year" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "trials_user_id_started_at_index" ON "trials" USING btree ("user_id","started_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "trials_paper_id_index" ON "trials" USING btree ("paper_id");--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_trial_id_trials_id_fk" FOREIGN KEY ("trial_id") REFERENCES "public"."trials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "submissions_trial_id_index" ON "submissions" USING btree ("trial_id") WHERE "submissions"."trial_id" is not null;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_context_check" CHECK (num_nonnulls("submissions"."assignment_item_id", "submissions"."exam_attempt_id", "submissions"."contest_id", "submissions"."trial_id") <= 1);