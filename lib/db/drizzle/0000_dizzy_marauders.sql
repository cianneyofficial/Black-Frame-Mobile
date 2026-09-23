CREATE TYPE "public"."phone_media_type" AS ENUM('image', 'video');--> statement-breakpoint
CREATE TYPE "public"."phone_status" AS ENUM('Disponible', 'Réservé', 'Vendu');--> statement-breakpoint
CREATE TABLE "exchange_rates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"currency_from" text NOT NULL,
	"currency_to" text NOT NULL,
	"rate" numeric(14, 6) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "phone_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"legacy_id" text,
	"phone_id" uuid NOT NULL,
	"type" "phone_media_type" NOT NULL,
	"url" text NOT NULL,
	"filename" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "phones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"legacy_id" text,
	"model" text NOT NULL,
	"purchase_price" numeric(14, 2) NOT NULL,
	"repair_cost" numeric(14, 2) NOT NULL,
	"sale_price" numeric(14, 2) NOT NULL,
	"minimum_price" numeric(14, 2) NOT NULL,
	"status" "phone_status" NOT NULL,
	"purchase_date" date NOT NULL,
	"sold_date" date,
	"notes" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "phone_media" ADD CONSTRAINT "phone_media_phone_id_phones_id_fk" FOREIGN KEY ("phone_id") REFERENCES "public"."phones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exchange_rates_currency_pair_unique" ON "exchange_rates" USING btree ("currency_from","currency_to");--> statement-breakpoint
CREATE UNIQUE INDEX "phone_media_legacy_id_unique" ON "phone_media" USING btree ("legacy_id");--> statement-breakpoint
CREATE UNIQUE INDEX "phones_legacy_id_unique" ON "phones" USING btree ("legacy_id");