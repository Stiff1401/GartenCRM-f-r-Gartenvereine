CREATE TYPE "public"."defect_status" AS ENUM('open', 'reminded', 'warning_sent', 'resolved', 'deducted_in_valuation');--> statement-breakpoint
CREATE TYPE "public"."inspection_reason" AS ENUM('regular', 'tenant_change', 'complaint', 'other');--> statement-breakpoint
CREATE TYPE "public"."meter_reading_type" AS ENUM('annual', 'interim', 'replacement_out', 'replacement_in', 'estimated');--> statement-breakpoint
CREATE TYPE "public"."meter_scope" AS ENUM('facility_main', 'common', 'plot');--> statement-breakpoint
CREATE TYPE "public"."meter_status" AS ENUM('active', 'replaced', 'inactive');--> statement-breakpoint
CREATE TYPE "public"."meter_type" AS ENUM('water', 'electricity', 'wastewater', 'other');--> statement-breakpoint
CREATE TYPE "public"."work_event_status" AS ENUM('planned', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."work_log_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TABLE "defects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"inspection_id" uuid NOT NULL,
	"plot_id" uuid NOT NULL,
	"category" text NOT NULL,
	"severity" integer DEFAULT 2 NOT NULL,
	"description" text NOT NULL,
	"photo_url" text,
	"due_date" text,
	"follow_up_date" text,
	"status" "defect_status" DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inspections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"facility_id" uuid NOT NULL,
	"inspection_date" text NOT NULL,
	"reason" "inspection_reason" DEFAULT 'regular' NOT NULL,
	"inspector_user_id" uuid,
	"summary" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meter_readings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"meter_id" uuid NOT NULL,
	"reading_date" text NOT NULL,
	"value" numeric(14, 4) NOT NULL,
	"reading_type" "meter_reading_type" DEFAULT 'annual' NOT NULL,
	"photo_url" text,
	"note" text,
	"recorded_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"facility_id" uuid NOT NULL,
	"plot_id" uuid,
	"meter_number" text NOT NULL,
	"type" "meter_type" NOT NULL,
	"scope" "meter_scope" NOT NULL,
	"unit" text NOT NULL,
	"multiplier" numeric(10, 4) DEFAULT '1.0000' NOT NULL,
	"installed_at" text NOT NULL,
	"removed_at" text,
	"calibration_due_at" text,
	"replaced_meter_id" uuid,
	"status" "meter_status" DEFAULT 'active' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"facility_id" uuid,
	"title" text NOT NULL,
	"description" text,
	"event_date" text NOT NULL,
	"duration_hours" numeric(5, 2) NOT NULL,
	"max_helpers" integer,
	"status" "work_event_status" DEFAULT 'planned' NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_exemptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"reduction_percent" integer DEFAULT 100 NOT NULL,
	"valid_from" text NOT NULL,
	"valid_to" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"event_id" uuid,
	"work_date" text NOT NULL,
	"hours" numeric(5, 2) NOT NULL,
	"description" text,
	"status" "work_log_status" DEFAULT 'approved' NOT NULL,
	"confirmed_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "defects" ADD CONSTRAINT "defects_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "defects" ADD CONSTRAINT "defects_inspection_id_inspections_id_fk" FOREIGN KEY ("inspection_id") REFERENCES "public"."inspections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "defects" ADD CONSTRAINT "defects_plot_id_plots_id_fk" FOREIGN KEY ("plot_id") REFERENCES "public"."plots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_facility_id_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_inspector_user_id_users_id_fk" FOREIGN KEY ("inspector_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meter_readings" ADD CONSTRAINT "meter_readings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meter_readings" ADD CONSTRAINT "meter_readings_meter_id_meters_id_fk" FOREIGN KEY ("meter_id") REFERENCES "public"."meters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meter_readings" ADD CONSTRAINT "meter_readings_recorded_by_user_id_users_id_fk" FOREIGN KEY ("recorded_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meters" ADD CONSTRAINT "meters_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meters" ADD CONSTRAINT "meters_facility_id_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meters" ADD CONSTRAINT "meters_plot_id_plots_id_fk" FOREIGN KEY ("plot_id") REFERENCES "public"."plots"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_events" ADD CONSTRAINT "work_events_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_events" ADD CONSTRAINT "work_events_facility_id_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_events" ADD CONSTRAINT "work_events_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_exemptions" ADD CONSTRAINT "work_exemptions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_exemptions" ADD CONSTRAINT "work_exemptions_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_logs" ADD CONSTRAINT "work_logs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_logs" ADD CONSTRAINT "work_logs_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_logs" ADD CONSTRAINT "work_logs_event_id_work_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."work_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_logs" ADD CONSTRAINT "work_logs_confirmed_by_user_id_users_id_fk" FOREIGN KEY ("confirmed_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "defects_tenant_status_idx" ON "defects" USING btree ("tenant_id","status");--> statement-breakpoint
CREATE INDEX "inspections_tenant_date_idx" ON "inspections" USING btree ("tenant_id","inspection_date");--> statement-breakpoint
CREATE INDEX "meter_readings_tenant_meter_date_idx" ON "meter_readings" USING btree ("tenant_id","meter_id","reading_date");--> statement-breakpoint
CREATE UNIQUE INDEX "meters_tenant_number_idx" ON "meters" USING btree ("tenant_id","meter_number");--> statement-breakpoint
CREATE INDEX "meters_tenant_facility_idx" ON "meters" USING btree ("tenant_id","facility_id");--> statement-breakpoint
CREATE INDEX "meters_tenant_plot_idx" ON "meters" USING btree ("tenant_id","plot_id");--> statement-breakpoint
CREATE INDEX "work_events_tenant_date_idx" ON "work_events" USING btree ("tenant_id","event_date");--> statement-breakpoint
CREATE INDEX "work_exemptions_tenant_member_idx" ON "work_exemptions" USING btree ("tenant_id","member_id");--> statement-breakpoint
CREATE INDEX "work_logs_tenant_member_date_idx" ON "work_logs" USING btree ("tenant_id","member_id","work_date");