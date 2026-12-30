CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"subject" text DEFAULT 'informatics' NOT NULL,
	"grade" integer,
	"asset_id" uuid NOT NULL,
	"share" text DEFAULT 'private' NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_grade_check" CHECK ("documents"."grade" between 1 and 12),
	CONSTRAINT "documents_share_check" CHECK ("documents"."share" in ('private', 'review', 'open'))
);
--> statement-breakpoint
ALTER TABLE "attempts" DROP CONSTRAINT "attempts_context_check";--> statement-breakpoint
ALTER TABLE "attempts" ADD COLUMN "practice_quiz_id" uuid;--> statement-breakpoint
ALTER TABLE "quizzes" ADD COLUMN "share" text DEFAULT 'private' NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_subject_subjects_code_fk" FOREIGN KEY ("subject") REFERENCES "public"."subjects"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_asset_id_media_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."media_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "documents_subject_share_index" ON "documents" USING btree ("subject","share");--> statement-breakpoint
CREATE INDEX "documents_created_by_index" ON "documents" USING btree ("created_by");--> statement-breakpoint
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_practice_quiz_id_quizzes_id_fk" FOREIGN KEY ("practice_quiz_id") REFERENCES "public"."quizzes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attempts_practice_quiz_id_user_id_index" ON "attempts" USING btree ("practice_quiz_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "attempts_practice_open_unique" ON "attempts" USING btree ("practice_quiz_id","user_id") WHERE "attempts"."status" = 'IN_PROGRESS';--> statement-breakpoint
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_context_check" CHECK (num_nonnulls("attempts"."assignment_item_id", "attempts"."exam_id", "attempts"."practice_quiz_id") = 1);--> statement-breakpoint
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_share_check" CHECK ("quizzes"."share" in ('private', 'review', 'open'));