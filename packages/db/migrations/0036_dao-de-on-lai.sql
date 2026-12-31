CREATE TABLE "question_reviews" (
	"user_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"attempt_id" uuid NOT NULL,
	"subject" text DEFAULT 'informatics' NOT NULL,
	"step" integer DEFAULT 0 NOT NULL,
	"due_on" date,
	"answered_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "question_reviews_user_id_question_id_pk" PRIMARY KEY("user_id","question_id"),
	CONSTRAINT "question_reviews_step_check" CHECK ("question_reviews"."step" between 0 and 3),
	CONSTRAINT "question_reviews_due_check" CHECK (("question_reviews"."step" = 3) = ("question_reviews"."due_on" is null))
);
--> statement-breakpoint
ALTER TABLE "attempts" ADD COLUMN "order_json" jsonb;--> statement-breakpoint
ALTER TABLE "attempts" ADD COLUMN "collected_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "exams" ADD COLUMN "shuffle" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "quizzes" ADD COLUMN "shuffle" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "question_reviews" ADD CONSTRAINT "question_reviews_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_reviews" ADD CONSTRAINT "question_reviews_attempt_id_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."attempts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_reviews" ADD CONSTRAINT "question_reviews_subject_subjects_code_fk" FOREIGN KEY ("subject") REFERENCES "public"."subjects"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "question_reviews_user_id_subject_due_on_index" ON "question_reviews" USING btree ("user_id","subject","due_on");--> statement-breakpoint
CREATE INDEX "question_reviews_attempt_id_index" ON "question_reviews" USING btree ("attempt_id");--> statement-breakpoint
CREATE INDEX "attempts_uncollected_index" ON "attempts" USING btree ("user_id") WHERE "attempts"."status" = 'SUBMITTED' and "attempts"."collected_at" is null;