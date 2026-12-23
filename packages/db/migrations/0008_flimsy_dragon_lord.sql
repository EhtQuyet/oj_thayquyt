CREATE TABLE "scratch_activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"difficulty" text NOT NULL,
	"content_json" jsonb NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"review_note" text,
	"published_version_id" uuid,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scratch_activities_slug_unique" UNIQUE("slug"),
	CONSTRAINT "scratch_activities_status_check" CHECK ("scratch_activities"."status" in ('draft', 'review', 'published', 'archived')),
	CONSTRAINT "scratch_activities_difficulty_check" CHECK ("scratch_activities"."difficulty" in ('basic', 'intermediate', 'advanced'))
);
--> statement-breakpoint
CREATE TABLE "scratch_activity_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"activity_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"title" text NOT NULL,
	"difficulty" text NOT NULL,
	"content_json" jsonb NOT NULL,
	"search_text" text NOT NULL,
	"published_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scratch_activity_versions_activity_id_version_unique" UNIQUE("activity_id","version")
);
--> statement-breakpoint
CREATE TABLE "scratch_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"activity_id" uuid NOT NULL,
	"activity_version_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"project_url" text NOT NULL,
	"note" text NOT NULL,
	"status" text DEFAULT 'SUBMITTED' NOT NULL,
	"submitted_at" timestamp with time zone NOT NULL,
	"points" integer[],
	"score" integer,
	"feedback" text,
	"reviewer_id" uuid,
	"reviewed_at" timestamp with time zone,
	CONSTRAINT "scratch_submissions_status_check" CHECK ("scratch_submissions"."status" in ('SUBMITTED', 'REVIEWED')),
	CONSTRAINT "scratch_submissions_review_check" CHECK (("scratch_submissions"."status" = 'REVIEWED') = (num_nonnulls("scratch_submissions"."points", "scratch_submissions"."score", "scratch_submissions"."feedback", "scratch_submissions"."reviewer_id", "scratch_submissions"."reviewed_at") = 5))
);
--> statement-breakpoint
ALTER TABLE "scratch_activities" ADD CONSTRAINT "scratch_activities_published_version_id_scratch_activity_versions_id_fk" FOREIGN KEY ("published_version_id") REFERENCES "public"."scratch_activity_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scratch_activities" ADD CONSTRAINT "scratch_activities_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scratch_activity_versions" ADD CONSTRAINT "scratch_activity_versions_activity_id_scratch_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."scratch_activities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scratch_activity_versions" ADD CONSTRAINT "scratch_activity_versions_published_by_users_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scratch_submissions" ADD CONSTRAINT "scratch_submissions_activity_id_scratch_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."scratch_activities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scratch_submissions" ADD CONSTRAINT "scratch_submissions_activity_version_id_scratch_activity_versions_id_fk" FOREIGN KEY ("activity_version_id") REFERENCES "public"."scratch_activity_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scratch_submissions" ADD CONSTRAINT "scratch_submissions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scratch_submissions" ADD CONSTRAINT "scratch_submissions_reviewer_id_users_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "scratch_activities_created_by_index" ON "scratch_activities" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "scratch_activities_published_version_id_index" ON "scratch_activities" USING btree ("published_version_id");--> statement-breakpoint
CREATE UNIQUE INDEX "scratch_submissions_waiting_unique" ON "scratch_submissions" USING btree ("activity_id","user_id") WHERE "scratch_submissions"."status" = 'SUBMITTED';--> statement-breakpoint
CREATE INDEX "scratch_submissions_user_id_submitted_at_index" ON "scratch_submissions" USING btree ("user_id","submitted_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "scratch_submissions_activity_id_status_submitted_at_index" ON "scratch_submissions" USING btree ("activity_id","status","submitted_at");