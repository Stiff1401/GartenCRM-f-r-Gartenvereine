CREATE TYPE "public"."deposit_status" AS ENUM('pending', 'paid', 'partially_refunded', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."dispatch_channel" AS ENUM('email', 'post');--> statement-breakpoint
CREATE TYPE "public"."lease_party_role" AS ENUM('primary_tenant', 'co_tenant', 'billing_recipient');--> statement-breakpoint
CREATE TYPE "public"."lease_status" AS ENUM('active', 'terminated', 'ended');--> statement-breakpoint
CREATE TYPE "public"."lease_type" AS ENUM('sublease', 'special');--> statement-breakpoint
CREATE TYPE "public"."member_type" AS ENUM('active_tenant', 'co_tenant', 'passive', 'honorary', 'former', 'applicant');--> statement-breakpoint
CREATE TYPE "public"."plot_status" AS ENUM('leased', 'terminated', 'vacant', 'in_valuation', 'inactive');--> statement-breakpoint
CREATE TYPE "public"."waitlist_status" AS ENUM('waiting', 'invited', 'accepted', 'declined', 'expired');--> statement-breakpoint
CREATE TABLE "facilities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"address" text,
	"description" text,
	"map_image_url" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lease_parties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"lease_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"role" "lease_party_role" DEFAULT 'primary_tenant' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"plot_id" uuid NOT NULL,
	"contract_number" text NOT NULL,
	"lease_type" "lease_type" DEFAULT 'sublease' NOT NULL,
	"status" "lease_status" DEFAULT 'active' NOT NULL,
	"start_date" text NOT NULL,
	"termination_received_at" text,
	"end_date" text,
	"admission_fee_cents" integer DEFAULT 0 NOT NULL,
	"valuation_fee_cents" integer DEFAULT 0 NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid,
	"member_number" text,
	"member_type" "member_type" DEFAULT 'active_tenant' NOT NULL,
	"salutation" text,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"street" text,
	"postal_code" text,
	"city" text,
	"email" text,
	"phone" text,
	"birth_date" text,
	"joined_at" text,
	"left_at" text,
	"preferred_dispatch" "dispatch_channel" DEFAULT 'email' NOT NULL,
	"notes" text,
	"anonymized_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"facility_id" uuid NOT NULL,
	"pricing_zone_id" uuid,
	"plot_number" text NOT NULL,
	"area_sqm" numeric(10, 2) NOT NULL,
	"extra_area_sqm" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"status" "plot_status" DEFAULT 'vacant' NOT NULL,
	"has_electricity" boolean DEFAULT true NOT NULL,
	"has_seasonal_water" boolean DEFAULT true NOT NULL,
	"has_year_round_water" boolean DEFAULT false NOT NULL,
	"has_septic_tank" boolean DEFAULT false NOT NULL,
	"cabin_area_sqm" numeric(8, 2),
	"cabin_build_year" integer,
	"cabin_protected" boolean DEFAULT false NOT NULL,
	"map_geometry" jsonb,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pricing_zones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"facility_id" uuid NOT NULL,
	"name" text NOT NULL,
	"rent_per_sqm_eur" numeric(10, 4) NOT NULL,
	"valid_from" text NOT NULL,
	"valid_to" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "security_deposits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"lease_id" uuid NOT NULL,
	"required_amount_cents" integer NOT NULL,
	"paid_amount_cents" integer DEFAULT 0 NOT NULL,
	"paid_at" text,
	"custody_account" text,
	"refunded_amount_cents" integer DEFAULT 0 NOT NULL,
	"refunded_at" text,
	"deduction_notes" text,
	"status" "deposit_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "waitlist_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"preferred_facility_id" uuid,
	"applied_at" text NOT NULL,
	"priority_score" integer DEFAULT 0 NOT NULL,
	"min_area_sqm" integer,
	"max_area_sqm" integer,
	"max_budget_cents" integer,
	"status" "waitlist_status" DEFAULT 'waiting' NOT NULL,
	"assigned_plot_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "facilities" ADD CONSTRAINT "facilities_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lease_parties" ADD CONSTRAINT "lease_parties_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lease_parties" ADD CONSTRAINT "lease_parties_lease_id_leases_id_fk" FOREIGN KEY ("lease_id") REFERENCES "public"."leases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lease_parties" ADD CONSTRAINT "lease_parties_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leases" ADD CONSTRAINT "leases_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leases" ADD CONSTRAINT "leases_plot_id_plots_id_fk" FOREIGN KEY ("plot_id") REFERENCES "public"."plots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plots" ADD CONSTRAINT "plots_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plots" ADD CONSTRAINT "plots_facility_id_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plots" ADD CONSTRAINT "plots_pricing_zone_id_pricing_zones_id_fk" FOREIGN KEY ("pricing_zone_id") REFERENCES "public"."pricing_zones"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pricing_zones" ADD CONSTRAINT "pricing_zones_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pricing_zones" ADD CONSTRAINT "pricing_zones_facility_id_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "security_deposits" ADD CONSTRAINT "security_deposits_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "security_deposits" ADD CONSTRAINT "security_deposits_lease_id_leases_id_fk" FOREIGN KEY ("lease_id") REFERENCES "public"."leases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_preferred_facility_id_facilities_id_fk" FOREIGN KEY ("preferred_facility_id") REFERENCES "public"."facilities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_assigned_plot_id_plots_id_fk" FOREIGN KEY ("assigned_plot_id") REFERENCES "public"."plots"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "facilities_tenant_name_idx" ON "facilities" USING btree ("tenant_id","name");--> statement-breakpoint
CREATE INDEX "facilities_tenant_idx" ON "facilities" USING btree ("tenant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "lease_parties_unique_idx" ON "lease_parties" USING btree ("lease_id","member_id","role");--> statement-breakpoint
CREATE INDEX "lease_parties_member_idx" ON "lease_parties" USING btree ("tenant_id","member_id");--> statement-breakpoint
CREATE UNIQUE INDEX "leases_tenant_contract_idx" ON "leases" USING btree ("tenant_id","contract_number");--> statement-breakpoint
CREATE INDEX "leases_tenant_plot_idx" ON "leases" USING btree ("tenant_id","plot_id");--> statement-breakpoint
CREATE INDEX "leases_tenant_status_idx" ON "leases" USING btree ("tenant_id","status");--> statement-breakpoint
CREATE INDEX "members_tenant_name_idx" ON "members" USING btree ("tenant_id","last_name","first_name");--> statement-breakpoint
CREATE INDEX "members_tenant_type_idx" ON "members" USING btree ("tenant_id","member_type");--> statement-breakpoint
CREATE UNIQUE INDEX "plots_tenant_facility_number_idx" ON "plots" USING btree ("tenant_id","facility_id","plot_number");--> statement-breakpoint
CREATE INDEX "plots_tenant_status_idx" ON "plots" USING btree ("tenant_id","status");--> statement-breakpoint
CREATE INDEX "pricing_zones_tenant_facility_idx" ON "pricing_zones" USING btree ("tenant_id","facility_id");--> statement-breakpoint
CREATE UNIQUE INDEX "security_deposits_lease_idx" ON "security_deposits" USING btree ("lease_id");--> statement-breakpoint
CREATE INDEX "security_deposits_tenant_idx" ON "security_deposits" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "waitlist_tenant_status_idx" ON "waitlist_entries" USING btree ("tenant_id","status");