CREATE TABLE "submission_test_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"submission_id" uuid NOT NULL,
	"group_index" integer NOT NULL,
	"test_index" integer NOT NULL,
	"verdict" text NOT NULL,
	"judge0_status_id" integer NOT NULL,
	"execution_time_ms" integer,
	"memory_kb" integer,
	"judged_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "submission_test_results_submission_id_group_index_test_index_unique" UNIQUE("submission_id","group_index","test_index")
);
--> statement-breakpoint
CREATE TABLE "submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"problem_id" uuid NOT NULL,
	"problem_version_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"client_request_id" uuid NOT NULL,
	"language_code" text NOT NULL,
	"source_code" text NOT NULL,
	"status" text DEFAULT 'QUEUED' NOT NULL,
	"verdict" text,
	"score" integer,
	"group_results_json" jsonb,
	"compile_output" text,
	"execution_time_ms" integer,
	"memory_kb" integer,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"judged_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "submissions_user_id_client_request_id_unique" UNIQUE("user_id","client_request_id"),
	CONSTRAINT "submissions_status_check" CHECK ("submissions"."status" in ('QUEUED', 'RUNNING', 'FINAL')),
	CONSTRAINT "submissions_final_check" CHECK (("submissions"."status" = 'FINAL') = ("submissions"."verdict" is not null and "submissions"."score" is not null))
);
--> statement-breakpoint
ALTER TABLE "submission_test_results" ADD CONSTRAINT "submission_test_results_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_problem_version_id_problem_versions_id_fk" FOREIGN KEY ("problem_version_id") REFERENCES "public"."problem_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "submissions_user_id_submitted_at_index" ON "submissions" USING btree ("user_id","submitted_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "submissions_problem_id_verdict_index" ON "submissions" USING btree ("problem_id","verdict");--> statement-breakpoint
CREATE INDEX "submissions_waiting_index" ON "submissions" USING btree ("submitted_at") WHERE "submissions"."status" <> 'FINAL';