CREATE TYPE "public"."bank_import_status" AS ENUM('imported', 'reviewed');--> statement-breakpoint
CREATE TYPE "public"."donation_receipt_status" AS ENUM('draft', 'issued', 'void');--> statement-breakpoint
CREATE TYPE "public"."donation_type" AS ENUM('money', 'in_kind', 'expense_waiver');--> statement-breakpoint
CREATE TYPE "public"."mandate_status" AS ENUM('active', 'revoked', 'expired');--> statement-breakpoint
CREATE TABLE "bank_imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"financial_account_id" uuid NOT NULL,
	"file_name" text NOT NULL,
	"source_format" text NOT NULL,
	"status" "bank_import_status" DEFAULT 'imported' NOT NULL,
	"imported_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"import_id" uuid NOT NULL,
	"transaction_date" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"counterparty_name" text,
	"counterparty_iban" text,
	"reference" text,
	"fingerprint" text NOT NULL,
	"matched_invoice_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "donation_receipts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"receipt_number" serial NOT NULL,
	"member_id" uuid,
	"donor_name" text NOT NULL,
	"donor_address" text NOT NULL,
	"donation_type" "donation_type" NOT NULL,
	"amount_cents" integer NOT NULL,
	"received_at" text NOT NULL,
	"purpose" text NOT NULL,
	"status" "donation_receipt_status" DEFAULT 'draft' NOT NULL,
	"issued_at" timestamp with time zone,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sepa_export_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"export_id" uuid NOT NULL,
	"invoice_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sepa_exports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"message_id" text NOT NULL,
	"due_date" text NOT NULL,
	"xml_content" text NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sepa_mandates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"mandate_reference" text NOT NULL,
	"signed_at" text NOT NULL,
	"debtor_iban_encrypted" text NOT NULL,
	"debtor_bic" text,
	"sequence_type" text DEFAULT 'FRST' NOT NULL,
	"status" "mandate_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "financial_accounts" ADD COLUMN "accounting_code" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "issued_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "hash_sha256" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "sepa_exported_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ledger_transactions" ADD COLUMN "receipt_object_key" text;--> statement-breakpoint
ALTER TABLE "bank_imports" ADD CONSTRAINT "bank_imports_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_imports" ADD CONSTRAINT "bank_imports_financial_account_id_financial_accounts_id_fk" FOREIGN KEY ("financial_account_id") REFERENCES "public"."financial_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_imports" ADD CONSTRAINT "bank_imports_imported_by_user_id_users_id_fk" FOREIGN KEY ("imported_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_transactions" ADD CONSTRAINT "bank_transactions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_transactions" ADD CONSTRAINT "bank_transactions_import_id_bank_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."bank_imports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_transactions" ADD CONSTRAINT "bank_transactions_matched_invoice_id_invoices_id_fk" FOREIGN KEY ("matched_invoice_id") REFERENCES "public"."invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_receipts" ADD CONSTRAINT "donation_receipts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_receipts" ADD CONSTRAINT "donation_receipts_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_receipts" ADD CONSTRAINT "donation_receipts_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepa_export_lines" ADD CONSTRAINT "sepa_export_lines_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepa_export_lines" ADD CONSTRAINT "sepa_export_lines_export_id_sepa_exports_id_fk" FOREIGN KEY ("export_id") REFERENCES "public"."sepa_exports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepa_export_lines" ADD CONSTRAINT "sepa_export_lines_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepa_exports" ADD CONSTRAINT "sepa_exports_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepa_exports" ADD CONSTRAINT "sepa_exports_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepa_mandates" ADD CONSTRAINT "sepa_mandates_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepa_mandates" ADD CONSTRAINT "sepa_mandates_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bank_imports_tenant_created_idx" ON "bank_imports" USING btree ("tenant_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_transactions_tenant_fingerprint_idx" ON "bank_transactions" USING btree ("tenant_id","fingerprint");--> statement-breakpoint
CREATE INDEX "bank_transactions_tenant_date_idx" ON "bank_transactions" USING btree ("tenant_id","transaction_date");--> statement-breakpoint
CREATE INDEX "bank_transactions_tenant_invoice_idx" ON "bank_transactions" USING btree ("tenant_id","matched_invoice_id");--> statement-breakpoint
CREATE UNIQUE INDEX "donation_receipts_number_idx" ON "donation_receipts" USING btree ("receipt_number");--> statement-breakpoint
CREATE INDEX "donation_receipts_tenant_date_idx" ON "donation_receipts" USING btree ("tenant_id","received_at");--> statement-breakpoint
CREATE UNIQUE INDEX "sepa_export_lines_invoice_idx" ON "sepa_export_lines" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX "sepa_export_lines_tenant_export_idx" ON "sepa_export_lines" USING btree ("tenant_id","export_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sepa_exports_tenant_message_idx" ON "sepa_exports" USING btree ("tenant_id","message_id");--> statement-breakpoint
CREATE INDEX "sepa_exports_tenant_created_idx" ON "sepa_exports" USING btree ("tenant_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "sepa_mandates_tenant_reference_idx" ON "sepa_mandates" USING btree ("tenant_id","mandate_reference");--> statement-breakpoint
CREATE INDEX "sepa_mandates_tenant_member_idx" ON "sepa_mandates" USING btree ("tenant_id","member_id");