CREATE TYPE "public"."billing_line_type" AS ENUM('work_duty');--> statement-breakpoint
CREATE TYPE "public"."billing_run_status" AS ENUM('draft', 'issued', 'cancelled');--> statement-breakpoint
CREATE TABLE "billing_run_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"billing_run_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"line_type" "billing_line_type" NOT NULL,
	"billing_year" integer NOT NULL,
	"description" text NOT NULL,
	"unpaid_hours" numeric(7, 2) NOT NULL,
	"unit_amount_cents" integer NOT NULL,
	"amount_cents" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "billing_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"billing_year" integer NOT NULL,
	"status" "billing_run_status" DEFAULT 'draft' NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "billing_run_lines" ADD CONSTRAINT "billing_run_lines_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billing_run_lines" ADD CONSTRAINT "billing_run_lines_billing_run_id_billing_runs_id_fk" FOREIGN KEY ("billing_run_id") REFERENCES "public"."billing_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billing_run_lines" ADD CONSTRAINT "billing_run_lines_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billing_runs" ADD CONSTRAINT "billing_runs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billing_runs" ADD CONSTRAINT "billing_runs_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "billing_run_lines_unique_member_type_idx" ON "billing_run_lines" USING btree ("billing_run_id","member_id","line_type");--> statement-breakpoint
CREATE INDEX "billing_run_lines_tenant_member_idx" ON "billing_run_lines" USING btree ("tenant_id","member_id");--> statement-breakpoint
CREATE UNIQUE INDEX "billing_runs_tenant_year_idx" ON "billing_runs" USING btree ("tenant_id","billing_year");--> statement-breakpoint
CREATE INDEX "billing_runs_tenant_created_idx" ON "billing_runs" USING btree ("tenant_id","created_at");