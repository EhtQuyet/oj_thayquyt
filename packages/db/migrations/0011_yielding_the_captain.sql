CREATE TABLE "xp_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"source_type" text NOT NULL,
	"source_id" uuid,
	"difficulty" text,
	"points" integer NOT NULL,
	"reason" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "xp_transactions_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "xp_transactions_source_check" CHECK ("xp_transactions"."source_type" in ('lesson', 'course', 'problem', 'scratch', 'adjustment')),
	CONSTRAINT "xp_transactions_points_check" CHECK ("xp_transactions"."points" <> 0)
);
--> statement-breakpoint
ALTER TABLE "xp_transactions" ADD CONSTRAINT "xp_transactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "xp_transactions_user_id_created_at_index" ON "xp_transactions" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "xp_transactions_created_at_index" ON "xp_transactions" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "audit_logs_created_at_index" ON "audit_logs" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
-- Cộng điểm cho việc đã làm trước khi có sổ điểm. Số điểm khớp bảng XP trong packages/contracts/src/achievements.ts lúc viết.
INSERT INTO "xp_transactions" ("user_id", "source_type", "source_id", "points", "reason", "idempotency_key", "created_at")
SELECT p."user_id", 'lesson', p."lesson_id", 5, l."title", 'lesson:' || p."user_id" || ':' || p."lesson_id", p."completed_at"
FROM "lesson_progress" p JOIN "lessons" l ON l."id" = p."lesson_id"
WHERE p."completed_at" IS NOT NULL;--> statement-breakpoint
INSERT INTO "xp_transactions" ("user_id", "source_type", "source_id", "points", "reason", "idempotency_key", "created_at")
SELECT e."user_id", 'course', e."course_id", 30, c."title", 'course:' || e."user_id" || ':' || e."course_id", e."completed_at"
FROM "enrollments" e JOIN "courses" c ON c."id" = e."course_id"
WHERE e."completed_at" IS NOT NULL;--> statement-breakpoint
INSERT INTO "xp_transactions" ("user_id", "source_type", "source_id", "difficulty", "points", "reason", "idempotency_key", "created_at")
SELECT DISTINCT ON (s."user_id", s."problem_id") s."user_id", 'problem', s."problem_id", v."difficulty",
  CASE v."difficulty" WHEN 'basic' THEN 20 WHEN 'intermediate' THEN 40 ELSE 60 END,
  v."title", 'problem:' || s."user_id" || ':' || s."problem_id", coalesce(s."judged_at", s."submitted_at")
FROM "submissions" s JOIN "problem_versions" v ON v."id" = s."problem_version_id"
WHERE s."verdict" = 'ACCEPTED' AND s."exam_attempt_id" IS NULL
ORDER BY s."user_id", s."problem_id", s."submitted_at";--> statement-breakpoint
INSERT INTO "xp_transactions" ("user_id", "source_type", "source_id", "difficulty", "points", "reason", "idempotency_key", "created_at")
SELECT DISTINCT ON (s."user_id", s."activity_id") s."user_id", 'scratch', s."activity_id", v."difficulty",
  CASE v."difficulty" WHEN 'basic' THEN 20 WHEN 'intermediate' THEN 40 ELSE 60 END,
  v."title", 'scratch:' || s."user_id" || ':' || s."activity_id", s."reviewed_at"
FROM "scratch_submissions" s JOIN "scratch_activity_versions" v ON v."id" = s."activity_version_id"
WHERE s."status" = 'REVIEWED' AND s."score" >= 50
ORDER BY s."user_id", s."activity_id", s."reviewed_at";
