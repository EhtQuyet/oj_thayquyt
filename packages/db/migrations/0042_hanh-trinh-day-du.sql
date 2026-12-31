ALTER TABLE "assignment_items" DROP CONSTRAINT "assignment_items_type_check";--> statement-breakpoint
DROP INDEX "journey_chapters_subject_index";--> statement-breakpoint
ALTER TABLE "journey_levels" ALTER COLUMN "quiz_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "question_reviews" ALTER COLUMN "attempt_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "assignment_items" ADD COLUMN "journey_id" uuid;--> statement-breakpoint
ALTER TABLE "journey_chapters" ADD COLUMN "free_order" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "journey_chapters" ADD COLUMN "share" text DEFAULT 'private' NOT NULL;--> statement-breakpoint
ALTER TABLE "journey_chapters" ADD COLUMN "created_by" uuid;--> statement-breakpoint
-- Chặng có trước bảng này thuộc về người soạn câu hỏi của nó.
UPDATE "journey_chapters" c SET "share" = case when c."open" then 'open' else 'private' end, "created_by" = (select q."created_by" from "journey_levels" l join "quizzes" q on q."id" = l."quiz_id" where l."chapter_id" = c."id" order by l."position" limit 1);--> statement-breakpoint
ALTER TABLE "journey_chapters" ALTER COLUMN "created_by" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "question_reviews" ADD COLUMN "journey_run_id" uuid;--> statement-breakpoint
ALTER TABLE "assignment_items" ADD CONSTRAINT "assignment_items_journey_id_journey_chapters_id_fk" FOREIGN KEY ("journey_id") REFERENCES "public"."journey_chapters"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journey_chapters" ADD CONSTRAINT "journey_chapters_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_reviews" ADD CONSTRAINT "question_reviews_journey_run_id_journey_runs_id_fk" FOREIGN KEY ("journey_run_id") REFERENCES "public"."journey_runs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assignment_items_journey_id_index" ON "assignment_items" USING btree ("journey_id");--> statement-breakpoint
CREATE INDEX "journey_chapters_subject_share_index" ON "journey_chapters" USING btree ("subject","share");--> statement-breakpoint
CREATE INDEX "journey_chapters_created_by_index" ON "journey_chapters" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "question_reviews_journey_run_id_index" ON "question_reviews" USING btree ("journey_run_id");--> statement-breakpoint
ALTER TABLE "assignment_items" ADD CONSTRAINT "assignment_items_type_check" CHECK (case "assignment_items"."item_type"
        when 'problem' then "assignment_items"."problem_id" is not null and num_nonnulls("assignment_items"."activity_id", "assignment_items"."quiz_id", "assignment_items"."journey_id") = 0
        when 'scratch' then "assignment_items"."activity_id" is not null and num_nonnulls("assignment_items"."problem_id", "assignment_items"."quiz_id", "assignment_items"."journey_id") = 0
        when 'quiz' then "assignment_items"."quiz_id" is not null and num_nonnulls("assignment_items"."problem_id", "assignment_items"."activity_id", "assignment_items"."journey_id") = 0
        when 'journey' then "assignment_items"."journey_id" is not null and num_nonnulls("assignment_items"."problem_id", "assignment_items"."activity_id", "assignment_items"."quiz_id") = 0
        when 'text' then num_nonnulls("assignment_items"."problem_id", "assignment_items"."activity_id", "assignment_items"."quiz_id", "assignment_items"."journey_id") = 0
        when 'url' then num_nonnulls("assignment_items"."problem_id", "assignment_items"."activity_id", "assignment_items"."quiz_id", "assignment_items"."journey_id") = 0
        when 'file' then num_nonnulls("assignment_items"."problem_id", "assignment_items"."activity_id", "assignment_items"."quiz_id", "assignment_items"."journey_id") = 0
        else false end);--> statement-breakpoint
ALTER TABLE "journey_chapters" ADD CONSTRAINT "journey_chapters_share_check" CHECK ("journey_chapters"."share" in ('private', 'review', 'open'));--> statement-breakpoint
ALTER TABLE "journey_levels" ADD CONSTRAINT "journey_levels_quiz_check" CHECK ("journey_levels"."kind" = 'boss' or "journey_levels"."quiz_id" is not null);--> statement-breakpoint
ALTER TABLE "question_reviews" ADD CONSTRAINT "question_reviews_from_check" CHECK (num_nonnulls("question_reviews"."attempt_id", "question_reviews"."journey_run_id") = 1);