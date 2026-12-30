INSERT INTO "subjects" ("code", "name") VALUES ('informatics', 'Tin học'), ('math', 'Toán'), ('physics', 'Vật lí'), ('chemistry', 'Hoá học') ON CONFLICT ("code") DO NOTHING;--> statement-breakpoint
ALTER TABLE "classrooms" ADD COLUMN "subject" text DEFAULT 'informatics' NOT NULL;--> statement-breakpoint
ALTER TABLE "classrooms" ADD COLUMN "grade" integer;--> statement-breakpoint
ALTER TABLE "course_versions" ADD COLUMN "subject" text DEFAULT 'informatics' NOT NULL;--> statement-breakpoint
ALTER TABLE "course_versions" ADD COLUMN "grade" integer;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "subject" text DEFAULT 'informatics' NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "grade" integer;--> statement-breakpoint
ALTER TABLE "quizzes" ADD COLUMN "subject" text DEFAULT 'informatics' NOT NULL;--> statement-breakpoint
ALTER TABLE "quizzes" ADD COLUMN "grade" integer;--> statement-breakpoint
ALTER TABLE "classrooms" ADD CONSTRAINT "classrooms_subject_subjects_code_fk" FOREIGN KEY ("subject") REFERENCES "public"."subjects"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_versions" ADD CONSTRAINT "course_versions_subject_subjects_code_fk" FOREIGN KEY ("subject") REFERENCES "public"."subjects"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_subject_subjects_code_fk" FOREIGN KEY ("subject") REFERENCES "public"."subjects"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_subject_subjects_code_fk" FOREIGN KEY ("subject") REFERENCES "public"."subjects"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classrooms" ADD CONSTRAINT "classrooms_grade_check" CHECK ("classrooms"."grade" between 1 and 12);--> statement-breakpoint
ALTER TABLE "course_versions" ADD CONSTRAINT "course_versions_grade_check" CHECK ("course_versions"."grade" between 1 and 12);--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_grade_check" CHECK ("courses"."grade" between 1 and 12);--> statement-breakpoint
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_grade_check" CHECK ("quizzes"."grade" between 1 and 12);