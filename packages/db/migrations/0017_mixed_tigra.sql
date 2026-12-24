CREATE TABLE "attendance" (
	"schedule_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"status" text NOT NULL,
	"marked_by" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attendance_schedule_id_user_id_pk" PRIMARY KEY("schedule_id","user_id"),
	CONSTRAINT "attendance_status_check" CHECK ("attendance"."status" in ('present', 'late', 'excused', 'absent'))
);
--> statement-breakpoint
ALTER TABLE "classroom_schedules" ADD COLUMN "series_id" uuid;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_schedule_id_classroom_schedules_id_fk" FOREIGN KEY ("schedule_id") REFERENCES "public"."classroom_schedules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_marked_by_users_id_fk" FOREIGN KEY ("marked_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attendance_user_id_index" ON "attendance" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "classroom_schedules_series_id_index" ON "classroom_schedules" USING btree ("series_id");