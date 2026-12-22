CREATE TABLE "dunning_policies" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"grace_days" integer DEFAULT 14 NOT NULL,
	"interval_days" integer DEFAULT 14 NOT NULL,
	"fee1_cents" integer DEFAULT 0 NOT NULL,
	"fee2_cents" integer DEFAULT 0 NOT NULL,
	"fee3_cents" integer DEFAULT 0 NOT NULL,
	"annual_interest_basis_points" integer DEFAULT 0 NOT NULL,
	"text1" text DEFAULT 'Zahlungserinnerung: Bitte begleichen Sie die offene Rechnung.' NOT NULL,
	"text2" text DEFAULT '1. Mahnung: Bitte begleichen Sie die offene Rechnung.' NOT NULL,
	"text3" text DEFAULT 'Weitere Mahnung: Bitte begleichen Sie die offene Rechnung.' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dunning_notices" ADD COLUMN "interest_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "dunning_notices" ADD COLUMN "text_snapshot" text DEFAULT 'Mahnung' NOT NULL;--> statement-breakpoint
ALTER TABLE "dunning_policies" ADD CONSTRAINT "dunning_policies_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;