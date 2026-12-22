CREATE TYPE "document_visibility" AS ENUM ('board', 'shared');
--> statement-breakpoint
CREATE TYPE "calendar_event_type" AS ENUM ('meeting', 'assembly', 'work', 'reading', 'fest', 'other');
--> statement-breakpoint
CREATE TYPE "dispatch_status" AS ENUM ('queued', 'sent', 'failed', 'printed');
--> statement-breakpoint
CREATE TABLE "documents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "category" text NOT NULL,
  "file_name" text NOT NULL,
  "content_type" text NOT NULL,
  "file_size" integer NOT NULL,
  "object_key" text NOT NULL,
  "hash_sha256" text NOT NULL,
  "visibility" "document_visibility" DEFAULT 'board' NOT NULL,
  "member_id" uuid REFERENCES "members"("id") ON DELETE SET NULL,
  "plot_id" uuid REFERENCES "plots"("id") ON DELETE SET NULL,
  "facility_id" uuid REFERENCES "facilities"("id") ON DELETE SET NULL,
  "uploaded_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "documents_tenant_created_idx" ON "documents" ("tenant_id", "created_at");
--> statement-breakpoint
CREATE INDEX "documents_tenant_member_idx" ON "documents" ("tenant_id", "member_id");
--> statement-breakpoint
CREATE TABLE "document_templates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "kind" text DEFAULT 'general' NOT NULL,
  "subject" text,
  "body_html" text NOT NULL,
  "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "document_templates_tenant_name_idx" ON "document_templates" ("tenant_id", "name");
--> statement-breakpoint
CREATE TABLE "calendar_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "description" text,
  "event_type" "calendar_event_type" DEFAULT 'other' NOT NULL,
  "starts_at" timestamptz NOT NULL,
  "ends_at" timestamptz,
  "location" text,
  "facility_id" uuid REFERENCES "facilities"("id") ON DELETE SET NULL,
  "attendee_member_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "calendar_events_tenant_start_idx" ON "calendar_events" ("tenant_id", "starts_at");
--> statement-breakpoint
CREATE TABLE "communication_batches" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "channel" text NOT NULL,
  "template_id" uuid REFERENCES "document_templates"("id") ON DELETE SET NULL,
  "subject" text,
  "body_html" text NOT NULL,
  "sort_by" text DEFAULT 'plot' NOT NULL,
  "attachment_document_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "communication_batches_tenant_created_idx" ON "communication_batches" ("tenant_id", "created_at");
--> statement-breakpoint
CREATE TABLE "dispatch_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "batch_id" uuid NOT NULL REFERENCES "communication_batches"("id") ON DELETE CASCADE,
  "member_id" uuid REFERENCES "members"("id") ON DELETE SET NULL,
  "recipient_name" text NOT NULL,
  "recipient_email" text,
  "recipient_street" text,
  "recipient_postal_code" text,
  "recipient_city" text,
  "rendered_html" text NOT NULL,
  "status" "dispatch_status" DEFAULT 'queued' NOT NULL,
  "error" text,
  "sent_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "dispatch_items_tenant_batch_idx" ON "dispatch_items" ("tenant_id", "batch_id");
--> statement-breakpoint
CREATE INDEX "dispatch_items_batch_status_idx" ON "dispatch_items" ("batch_id", "status");
