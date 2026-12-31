CREATE TABLE "slip_comments" (
	"classroom_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"month" text NOT NULL,
	"comment" text NOT NULL,
	"written_by" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "slip_comments_classroom_id_user_id_month_pk" PRIMARY KEY("classroom_id","user_id","month"),
	CONSTRAINT "slip_comments_month_check" CHECK ("slip_comments"."month" ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$')
);
--> statement-breakpoint
ALTER TABLE "slip_comments" ADD CONSTRAINT "slip_comments_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slip_comments" ADD CONSTRAINT "slip_comments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slip_comments" ADD CONSTRAINT "slip_comments_written_by_users_id_fk" FOREIGN KEY ("written_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "slip_comments_user_id_index" ON "slip_comments" USING btree ("user_id");