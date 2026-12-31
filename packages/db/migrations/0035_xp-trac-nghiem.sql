CREATE TABLE "question_awards" (
	"user_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "question_awards_user_id_question_id_pk" PRIMARY KEY("user_id","question_id")
);
--> statement-breakpoint
ALTER TABLE "xp_transactions" DROP CONSTRAINT "xp_transactions_source_check";--> statement-breakpoint
ALTER TABLE "question_awards" ADD CONSTRAINT "question_awards_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "xp_transactions" ADD CONSTRAINT "xp_transactions_source_check" CHECK ("xp_transactions"."source_type" in ('lesson', 'course', 'problem', 'scratch', 'quiz', 'quiz_more', 'mission', 'adjustment'));