CREATE TABLE "work_duty_policies" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"basis" text DEFAULT 'per_plot' NOT NULL,
	"annual_hours_per_plot" numeric(6, 2) DEFAULT '10.00' NOT NULL,
	"annual_hours_per_member" numeric(6, 2) DEFAULT '0.00' NOT NULL,
	"compensation_cents_per_hour" integer DEFAULT 2000 NOT NULL,
	"exemption_age" integer DEFAULT 70 NOT NULL,
	"carryover_enabled" boolean DEFAULT false NOT NULL,
	"carryover_limit_hours" numeric(6, 2) DEFAULT '0.00' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "work_duty_policies" ADD CONSTRAINT "work_duty_policies_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;