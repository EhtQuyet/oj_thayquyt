CREATE TABLE "assignment_answers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assignment_item_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"content" text NOT NULL,
	"submitted_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assignment_grades" (
	"assignment_item_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"score" numeric(6, 2),
	"feedback" text NOT NULL,
	"graded_by" uuid NOT NULL,
	"graded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "assignment_grades_assignment_item_id_user_id_pk" PRIMARY KEY("assignment_item_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "assignment_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assignment_id" uuid NOT NULL,
	"item_type" text NOT NULL,
	"problem_id" uuid,
	"activity_id" uuid,
	"quiz_id" uuid,
	"prompt" text NOT NULL,
	"points" integer NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "assignment_items_type_check" CHECK (case "assignment_items"."item_type"
        when 'problem' then "assignment_items"."problem_id" is not null and num_nonnulls("assignment_items"."activity_id", "assignment_items"."quiz_id") = 0
        when 'scratch' then "assignment_items"."activity_id" is not null and num_nonnulls("assignment_items"."problem_id", "assignment_items"."quiz_id") = 0
        when 'quiz' then "assignment_items"."quiz_id" is not null and num_nonnulls("assignment_items"."problem_id", "assignment_items"."activity_id") = 0
        when 'text' then num_nonnulls("assignment_items"."problem_id", "assignment_items"."activity_id", "assignment_items"."quiz_id") = 0
        when 'url' then num_nonnulls("assignment_items"."problem_id", "assignment_items"."activity_id", "assignment_items"."quiz_id") = 0
        else false end)
);
--> statement-breakpoint
CREATE TABLE "assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"classroom_id" uuid NOT NULL,
	"title" text NOT NULL,
	"instructions" text DEFAULT '' NOT NULL,
	"opens_at" timestamp with time zone,
	"due_at" timestamp with time zone,
	"late_policy" text DEFAULT 'accept' NOT NULL,
	"max_attempts" integer,
	"scoring_policy" text DEFAULT 'best' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assignments_status_check" CHECK ("assignments"."status" in ('draft', 'published', 'archived')),
	CONSTRAINT "assignments_late_check" CHECK ("assignments"."late_policy" in ('block', 'accept')),
	CONSTRAINT "assignments_scoring_check" CHECK ("assignments"."scoring_policy" in ('best', 'last')),
	CONSTRAINT "assignments_time_check" CHECK ("assignments"."due_at" > "assignments"."opens_at")
);
--> statement-breakpoint
CREATE TABLE "attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"assignment_item_id" uuid,
	"exam_id" uuid,
	"questions_json" jsonb NOT NULL,
	"answers_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'IN_PROGRESS' NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"deadline_at" timestamp with time zone,
	"saved_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"question_score" integer,
	CONSTRAINT "attempts_status_check" CHECK ("attempts"."status" in ('IN_PROGRESS', 'SUBMITTED')),
	CONSTRAINT "attempts_context_check" CHECK (num_nonnulls("attempts"."assignment_item_id", "attempts"."exam_id") = 1),
	CONSTRAINT "attempts_submitted_check" CHECK (("attempts"."status" = 'SUBMITTED') = (num_nonnulls("attempts"."submitted_at", "attempts"."question_score") = 2))
);
--> statement-breakpoint
CREATE TABLE "classroom_members" (
	"classroom_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classroom_members_classroom_id_user_id_pk" PRIMARY KEY("classroom_id","user_id"),
	CONSTRAINT "classroom_members_status_check" CHECK ("classroom_members"."status" in ('active', 'removed'))
);
--> statement-breakpoint
CREATE TABLE "classroom_schedules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"classroom_id" uuid NOT NULL,
	"title" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"timezone" text DEFAULT 'Asia/Ho_Chi_Minh' NOT NULL,
	"meeting_provider" text,
	"meeting_url" text,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classroom_schedules_status_check" CHECK ("classroom_schedules"."status" in ('scheduled', 'cancelled')),
	CONSTRAINT "classroom_schedules_time_check" CHECK ("classroom_schedules"."ends_at" > "classroom_schedules"."starts_at"),
	CONSTRAINT "classroom_schedules_meeting_check" CHECK (("classroom_schedules"."meeting_provider" is null) = ("classroom_schedules"."meeting_url" is null) and "classroom_schedules"."meeting_provider" in ('meet', 'zoom', 'other'))
);
--> statement-breakpoint
CREATE TABLE "classrooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"teacher_id" uuid NOT NULL,
	"join_code" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classrooms_join_code_unique" UNIQUE("join_code"),
	CONSTRAINT "classrooms_status_check" CHECK ("classrooms"."status" in ('active', 'archived'))
);
--> statement-breakpoint
CREATE TABLE "exam_problems" (
	"exam_id" uuid NOT NULL,
	"problem_id" uuid NOT NULL,
	"points" integer NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "exam_problems_exam_id_problem_id_pk" PRIMARY KEY("exam_id","problem_id")
);
--> statement-breakpoint
CREATE TABLE "exams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"classroom_id" uuid NOT NULL,
	"title" text NOT NULL,
	"instructions" text DEFAULT '' NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"duration_minutes" integer DEFAULT 45 NOT NULL,
	"questions_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"reveal" text DEFAULT 'closed' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exams_status_check" CHECK ("exams"."status" in ('draft', 'published')),
	CONSTRAINT "exams_reveal_check" CHECK ("exams"."reveal" in ('submit', 'closed', 'never')),
	CONSTRAINT "exams_time_check" CHECK ("exams"."ends_at" > "exams"."starts_at"),
	CONSTRAINT "exams_published_check" CHECK ("exams"."status" = 'draft' or num_nonnulls("exams"."starts_at", "exams"."ends_at") = 2)
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"link" text NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quizzes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"questions_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"duration_minutes" integer,
	"reveal" text DEFAULT 'submit' NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quizzes_reveal_check" CHECK ("quizzes"."reveal" in ('submit', 'closed', 'never'))
);
--> statement-breakpoint
DROP INDEX "scratch_submissions_waiting_unique";--> statement-breakpoint
ALTER TABLE "scratch_submissions" ADD COLUMN "assignment_item_id" uuid;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "assignment_item_id" uuid;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "exam_attempt_id" uuid;--> statement-breakpoint
ALTER TABLE "assignment_answers" ADD CONSTRAINT "assignment_answers_assignment_item_id_assignment_items_id_fk" FOREIGN KEY ("assignment_item_id") REFERENCES "public"."assignment_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_answers" ADD CONSTRAINT "assignment_answers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_grades" ADD CONSTRAINT "assignment_grades_assignment_item_id_assignment_items_id_fk" FOREIGN KEY ("assignment_item_id") REFERENCES "public"."assignment_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_grades" ADD CONSTRAINT "assignment_grades_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_grades" ADD CONSTRAINT "assignment_grades_graded_by_users_id_fk" FOREIGN KEY ("graded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_items" ADD CONSTRAINT "assignment_items_assignment_id_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."assignments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_items" ADD CONSTRAINT "assignment_items_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_items" ADD CONSTRAINT "assignment_items_activity_id_scratch_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."scratch_activities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_items" ADD CONSTRAINT "assignment_items_quiz_id_quizzes_id_fk" FOREIGN KEY ("quiz_id") REFERENCES "public"."quizzes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_assignment_item_id_assignment_items_id_fk" FOREIGN KEY ("assignment_item_id") REFERENCES "public"."assignment_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_exam_id_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."exams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classroom_members" ADD CONSTRAINT "classroom_members_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classroom_members" ADD CONSTRAINT "classroom_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classroom_schedules" ADD CONSTRAINT "classroom_schedules_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classrooms" ADD CONSTRAINT "classrooms_teacher_id_users_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_problems" ADD CONSTRAINT "exam_problems_exam_id_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."exams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_problems" ADD CONSTRAINT "exam_problems_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assignment_answers_assignment_item_id_user_id_submitted_at_index" ON "assignment_answers" USING btree ("assignment_item_id","user_id","submitted_at");--> statement-breakpoint
CREATE INDEX "assignment_items_assignment_id_index" ON "assignment_items" USING btree ("assignment_id");--> statement-breakpoint
CREATE INDEX "assignment_items_quiz_id_index" ON "assignment_items" USING btree ("quiz_id");--> statement-breakpoint
CREATE INDEX "assignments_classroom_id_index" ON "assignments" USING btree ("classroom_id");--> statement-breakpoint
CREATE INDEX "attempts_assignment_item_id_user_id_index" ON "attempts" USING btree ("assignment_item_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "attempts_open_unique" ON "attempts" USING btree ("assignment_item_id","user_id") WHERE "attempts"."status" = 'IN_PROGRESS';--> statement-breakpoint
CREATE UNIQUE INDEX "attempts_exam_unique" ON "attempts" USING btree ("exam_id","user_id");--> statement-breakpoint
CREATE INDEX "classroom_members_user_id_index" ON "classroom_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "classroom_schedules_classroom_id_starts_at_index" ON "classroom_schedules" USING btree ("classroom_id","starts_at");--> statement-breakpoint
CREATE INDEX "classrooms_teacher_id_index" ON "classrooms" USING btree ("teacher_id");--> statement-breakpoint
CREATE INDEX "exams_classroom_id_index" ON "exams" USING btree ("classroom_id");--> statement-breakpoint
CREATE INDEX "notifications_user_id_created_at_index" ON "notifications" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "notifications_unread_index" ON "notifications" USING btree ("user_id") WHERE "notifications"."read_at" is null;--> statement-breakpoint
CREATE INDEX "quizzes_created_by_index" ON "quizzes" USING btree ("created_by");--> statement-breakpoint
ALTER TABLE "scratch_submissions" ADD CONSTRAINT "scratch_submissions_assignment_item_id_assignment_items_id_fk" FOREIGN KEY ("assignment_item_id") REFERENCES "public"."assignment_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_assignment_item_id_assignment_items_id_fk" FOREIGN KEY ("assignment_item_id") REFERENCES "public"."assignment_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_exam_attempt_id_attempts_id_fk" FOREIGN KEY ("exam_attempt_id") REFERENCES "public"."attempts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "scratch_submissions_waiting_item_unique" ON "scratch_submissions" USING btree ("assignment_item_id","user_id") WHERE "scratch_submissions"."status" = 'SUBMITTED' and "scratch_submissions"."assignment_item_id" is not null;--> statement-breakpoint
CREATE INDEX "submissions_assignment_item_id_user_id_index" ON "submissions" USING btree ("assignment_item_id","user_id");--> statement-breakpoint
CREATE INDEX "submissions_exam_attempt_id_index" ON "submissions" USING btree ("exam_attempt_id");--> statement-breakpoint
CREATE UNIQUE INDEX "scratch_submissions_waiting_unique" ON "scratch_submissions" USING btree ("activity_id","user_id") WHERE "scratch_submissions"."status" = 'SUBMITTED' and "scratch_submissions"."assignment_item_id" is null;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_context_check" CHECK (num_nonnulls("submissions"."assignment_item_id", "submissions"."exam_attempt_id") <= 1);