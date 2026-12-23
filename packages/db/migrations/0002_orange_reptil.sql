ALTER TABLE "user_action_tokens" DROP CONSTRAINT "user_action_tokens_purpose_check";--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_status_check";--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "status" SET DEFAULT 'active';--> statement-breakpoint
-- Không còn bước kích hoạt email: tài khoản đang chờ được dùng luôn.
UPDATE "users" SET "status" = 'active' WHERE "status" = 'pending_verification';--> statement-breakpoint
DELETE FROM "user_action_tokens" WHERE "purpose" = 'verify_email';--> statement-breakpoint
ALTER TABLE "user_action_tokens" ADD CONSTRAINT "user_action_tokens_purpose_check" CHECK ("user_action_tokens"."purpose" in ('reset_password'));--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_status_check" CHECK ("users"."status" in ('active', 'suspended', 'deleted'));