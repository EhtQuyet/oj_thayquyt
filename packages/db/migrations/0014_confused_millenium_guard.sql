CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"purpose" text NOT NULL,
	"object_key" text NOT NULL,
	"original_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_at" timestamp with time zone,
	CONSTRAINT "media_assets_object_key_unique" UNIQUE("object_key"),
	CONSTRAINT "media_assets_purpose_check" CHECK ("media_assets"."purpose" in ('lesson_image', 'lesson_file', 'scratch', 'answer'))
);
--> statement-breakpoint
ALTER TABLE "assignment_items" DROP CONSTRAINT "assignment_items_type_check";--> statement-breakpoint
ALTER TABLE "scratch_submissions" ALTER COLUMN "project_url" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "assignment_answers" ADD COLUMN "asset_id" uuid;--> statement-breakpoint
ALTER TABLE "scratch_submissions" ADD COLUMN "asset_id" uuid;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "media_assets_owner_id_index" ON "media_assets" USING btree ("owner_id");--> statement-breakpoint
ALTER TABLE "assignment_answers" ADD CONSTRAINT "assignment_answers_asset_id_media_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."media_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scratch_submissions" ADD CONSTRAINT "scratch_submissions_asset_id_media_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."media_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assignment_answers_asset_id_index" ON "assignment_answers" USING btree ("asset_id");--> statement-breakpoint
CREATE INDEX "scratch_submissions_asset_id_index" ON "scratch_submissions" USING btree ("asset_id");--> statement-breakpoint
ALTER TABLE "assignment_items" ADD CONSTRAINT "assignment_items_type_check" CHECK (case "assignment_items"."item_type"
        when 'problem' then "assignment_items"."problem_id" is not null and num_nonnulls("assignment_items"."activity_id", "assignment_items"."quiz_id") = 0
        when 'scratch' then "assignment_items"."activity_id" is not null and num_nonnulls("assignment_items"."problem_id", "assignment_items"."quiz_id") = 0
        when 'quiz' then "assignment_items"."quiz_id" is not null and num_nonnulls("assignment_items"."problem_id", "assignment_items"."activity_id") = 0
        when 'text' then num_nonnulls("assignment_items"."problem_id", "assignment_items"."activity_id", "assignment_items"."quiz_id") = 0
        when 'url' then num_nonnulls("assignment_items"."problem_id", "assignment_items"."activity_id", "assignment_items"."quiz_id") = 0
        when 'file' then num_nonnulls("assignment_items"."problem_id", "assignment_items"."activity_id", "assignment_items"."quiz_id") = 0
        else false end);--> statement-breakpoint
ALTER TABLE "scratch_submissions" ADD CONSTRAINT "scratch_submissions_project_check" CHECK (num_nonnulls("scratch_submissions"."project_url", "scratch_submissions"."asset_id") = 1);