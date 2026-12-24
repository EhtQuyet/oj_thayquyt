CREATE TABLE "contest_classrooms" (
	"contest_id" uuid NOT NULL,
	"classroom_id" uuid NOT NULL,
	CONSTRAINT "contest_classrooms_contest_id_classroom_id_pk" PRIMARY KEY("contest_id","classroom_id")
);
--> statement-breakpoint
CREATE TABLE "contest_participants" (
	"contest_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"seat" integer NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contest_participants_contest_id_user_id_pk" PRIMARY KEY("contest_id","user_id"),
	CONSTRAINT "contest_participants_contest_id_seat_unique" UNIQUE("contest_id","seat")
);
--> statement-breakpoint
CREATE TABLE "contest_problems" (
	"contest_id" uuid NOT NULL,
	"problem_id" uuid NOT NULL,
	"points" integer NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "contest_problems_contest_id_problem_id_pk" PRIMARY KEY("contest_id","problem_id")
);
--> statement-breakpoint
CREATE TABLE "contests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"instructions" text DEFAULT '' NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"scoring" text DEFAULT 'ioi' NOT NULL,
	"board" text DEFAULT 'live' NOT NULL,
	"audience" text DEFAULT 'classes' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contests_scoring_check" CHECK ("contests"."scoring" in ('ioi', 'icpc')),
	CONSTRAINT "contests_board_check" CHECK ("contests"."board" in ('live', 'after')),
	CONSTRAINT "contests_audience_check" CHECK ("contests"."audience" in ('classes', 'public')),
	CONSTRAINT "contests_status_check" CHECK ("contests"."status" in ('draft', 'published')),
	CONSTRAINT "contests_time_check" CHECK ("contests"."ends_at" > "contests"."starts_at"),
	CONSTRAINT "contests_published_check" CHECK ("contests"."status" = 'draft' or num_nonnulls("contests"."starts_at", "contests"."ends_at") = 2)
);
--> statement-breakpoint
ALTER TABLE "submissions" DROP CONSTRAINT "submissions_context_check";--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "contest_id" uuid;--> statement-breakpoint
ALTER TABLE "contest_classrooms" ADD CONSTRAINT "contest_classrooms_contest_id_contests_id_fk" FOREIGN KEY ("contest_id") REFERENCES "public"."contests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contest_classrooms" ADD CONSTRAINT "contest_classrooms_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contest_participants" ADD CONSTRAINT "contest_participants_contest_id_contests_id_fk" FOREIGN KEY ("contest_id") REFERENCES "public"."contests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contest_participants" ADD CONSTRAINT "contest_participants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contest_problems" ADD CONSTRAINT "contest_problems_contest_id_contests_id_fk" FOREIGN KEY ("contest_id") REFERENCES "public"."contests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contest_problems" ADD CONSTRAINT "contest_problems_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contests" ADD CONSTRAINT "contests_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contest_classrooms_classroom_id_index" ON "contest_classrooms" USING btree ("classroom_id");--> statement-breakpoint
CREATE INDEX "contest_participants_user_id_index" ON "contest_participants" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "contests_created_by_index" ON "contests" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "contests_starts_at_index" ON "contests" USING btree ("starts_at" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_contest_id_contests_id_fk" FOREIGN KEY ("contest_id") REFERENCES "public"."contests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "submissions_contest_id_index" ON "submissions" USING btree ("contest_id") WHERE "submissions"."contest_id" is not null;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_context_check" CHECK (num_nonnulls("submissions"."assignment_item_id", "submissions"."exam_attempt_id", "submissions"."contest_id") <= 1);