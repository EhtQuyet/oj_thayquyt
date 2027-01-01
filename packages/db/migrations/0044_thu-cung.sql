CREATE TABLE "coin_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"source_type" text NOT NULL,
	"amount" integer NOT NULL,
	"reason" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "coin_transactions_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "coin_transactions_source_check" CHECK ("coin_transactions"."source_type" in ('level', 'task', 'egg', 'food', 'item')),
	CONSTRAINT "coin_transactions_amount_check" CHECK (case when "coin_transactions"."source_type" in ('level', 'task') then "coin_transactions"."amount" > 0 else "coin_transactions"."amount" < 0 end)
);
--> statement-breakpoint
CREATE TABLE "pet_items" (
	"user_id" uuid NOT NULL,
	"item" text NOT NULL,
	"placed" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pet_items_user_id_item_pk" PRIMARY KEY("user_id","item")
);
--> statement-breakpoint
CREATE TABLE "pets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"species" text NOT NULL,
	"name" text NOT NULL,
	"growth" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pets_user_id_species_unique" UNIQUE("user_id","species"),
	CONSTRAINT "pets_growth_check" CHECK ("pets"."growth" >= 0)
);
--> statement-breakpoint
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pet_items" ADD CONSTRAINT "pet_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pets" ADD CONSTRAINT "pets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "coin_transactions_user_id_created_at_index" ON "coin_transactions" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "pets_active_unique" ON "pets" USING btree ("user_id") WHERE "pets"."active";--> statement-breakpoint
INSERT INTO "coin_transactions" ("user_id", "source_type", "amount", "reason", "idempotency_key", "created_at")
SELECT r."user_id", 'level', (r."state_json"->>'coins')::int, c."title" || ': ' || l."title", 'level:' || r."id", r."finished_at"
FROM "journey_runs" r JOIN "journey_levels" l ON l."id" = r."level_id" JOIN "journey_chapters" c ON c."id" = l."chapter_id"
WHERE r."finished_at" IS NOT NULL AND (r."state_json"->>'coins')::int > 0;
