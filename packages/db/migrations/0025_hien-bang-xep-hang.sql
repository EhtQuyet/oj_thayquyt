ALTER TABLE "student_profiles" ALTER COLUMN "profile_visibility" SET DEFAULT 'public';--> statement-breakpoint
-- Trước đây phải có biệt danh mới bật được, nên ai chưa có biệt danh là chưa từng tự chọn ẩn.
UPDATE "student_profiles" SET "profile_visibility" = 'public' WHERE "profile_visibility" = 'private' AND "public_nickname" IS NULL;
