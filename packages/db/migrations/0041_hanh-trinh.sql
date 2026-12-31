CREATE TABLE "journey_chapters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject" text DEFAULT 'informatics' NOT NULL,
	"grade" integer NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"open" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "journey_chapters_grade_check" CHECK ("journey_chapters"."grade" between 1 and 12)
);
--> statement-breakpoint
CREATE TABLE "journey_levels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chapter_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"kind" text DEFAULT 'normal' NOT NULL,
	"title" text NOT NULL,
	"goal" text DEFAULT '' NOT NULL,
	"quiz_id" uuid NOT NULL,
	CONSTRAINT "journey_levels_kind_check" CHECK ("journey_levels"."kind" in ('normal', 'boss'))
);
--> statement-breakpoint
CREATE TABLE "journey_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"level_id" uuid NOT NULL,
	"questions_json" jsonb NOT NULL,
	"state_json" jsonb NOT NULL,
	"stars" integer,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "journey_runs_finished_check" CHECK (("journey_runs"."finished_at" is null) = ("journey_runs"."stars" is null) and "journey_runs"."stars" between 1 and 3)
);
--> statement-breakpoint
ALTER TABLE "xp_transactions" DROP CONSTRAINT "xp_transactions_source_check";--> statement-breakpoint
ALTER TABLE "journey_chapters" ADD CONSTRAINT "journey_chapters_subject_subjects_code_fk" FOREIGN KEY ("subject") REFERENCES "public"."subjects"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journey_levels" ADD CONSTRAINT "journey_levels_chapter_id_journey_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."journey_chapters"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journey_levels" ADD CONSTRAINT "journey_levels_quiz_id_quizzes_id_fk" FOREIGN KEY ("quiz_id") REFERENCES "public"."quizzes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journey_runs" ADD CONSTRAINT "journey_runs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journey_runs" ADD CONSTRAINT "journey_runs_level_id_journey_levels_id_fk" FOREIGN KEY ("level_id") REFERENCES "public"."journey_levels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "journey_chapters_subject_index" ON "journey_chapters" USING btree ("subject");--> statement-breakpoint
CREATE UNIQUE INDEX "journey_levels_chapter_id_position_index" ON "journey_levels" USING btree ("chapter_id","position");--> statement-breakpoint
CREATE INDEX "journey_levels_quiz_id_index" ON "journey_levels" USING btree ("quiz_id");--> statement-breakpoint
CREATE INDEX "journey_runs_user_id_level_id_index" ON "journey_runs" USING btree ("user_id","level_id");--> statement-breakpoint
CREATE INDEX "journey_runs_level_id_index" ON "journey_runs" USING btree ("level_id");--> statement-breakpoint
CREATE UNIQUE INDEX "journey_runs_open_unique" ON "journey_runs" USING btree ("user_id","level_id") WHERE "journey_runs"."finished_at" is null;--> statement-breakpoint
ALTER TABLE "xp_transactions" ADD CONSTRAINT "xp_transactions_source_check" CHECK ("xp_transactions"."source_type" in ('lesson', 'course', 'problem', 'scratch', 'quiz', 'quiz_more', 'journey', 'mission', 'adjustment'));