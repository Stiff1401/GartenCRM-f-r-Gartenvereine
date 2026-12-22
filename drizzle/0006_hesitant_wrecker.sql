CREATE TYPE "public"."account_kind" AS ENUM('income', 'expense');--> statement-breakpoint
CREATE TYPE "public"."financial_account_type" AS ENUM('bank', 'cash', 'savings', 'deposit');--> statement-breakpoint
CREATE TYPE "public"."ledger_direction" AS ENUM('income', 'expense');--> statement-breakpoint
CREATE TYPE "public"."tax_sphere" AS ENUM('ideell', 'vermoegensverwaltung', 'zweckbetrieb', 'wirtschaftlicher_geschaeftsbetrieb');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_number" text NOT NULL,
	"name" text NOT NULL,
	"standard" "skr_standard" NOT NULL,
	"kind" "account_kind" NOT NULL,
	"sphere" "tax_sphere" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "financial_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"account_type" "financial_account_type" NOT NULL,
	"opening_balance_cents" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ledger_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"transaction_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"direction" "ledger_direction" NOT NULL,
	"amount_cents" integer NOT NULL,
	"note" text
);
--> statement-breakpoint
CREATE TABLE "ledger_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"financial_account_id" uuid NOT NULL,
	"transaction_date" text NOT NULL,
	"value_date" text,
	"description" text NOT NULL,
	"receipt_reference" text,
	"total_amount_cents" integer NOT NULL,
	"is_locked" boolean DEFAULT false NOT NULL,
	"locked_at" timestamp with time zone,
	"hash_sha256" text,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_accounts" ADD CONSTRAINT "financial_accounts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_lines" ADD CONSTRAINT "ledger_lines_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_lines" ADD CONSTRAINT "ledger_lines_transaction_id_ledger_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."ledger_transactions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_lines" ADD CONSTRAINT "ledger_lines_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_transactions" ADD CONSTRAINT "ledger_transactions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_transactions" ADD CONSTRAINT "ledger_transactions_financial_account_id_financial_accounts_id_fk" FOREIGN KEY ("financial_account_id") REFERENCES "public"."financial_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_transactions" ADD CONSTRAINT "ledger_transactions_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_tenant_number_idx" ON "accounts" USING btree ("tenant_id","account_number");--> statement-breakpoint
CREATE INDEX "accounts_tenant_sphere_idx" ON "accounts" USING btree ("tenant_id","sphere");--> statement-breakpoint
CREATE UNIQUE INDEX "financial_accounts_tenant_name_idx" ON "financial_accounts" USING btree ("tenant_id","name");--> statement-breakpoint
CREATE INDEX "financial_accounts_tenant_idx" ON "financial_accounts" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "ledger_lines_tenant_transaction_idx" ON "ledger_lines" USING btree ("tenant_id","transaction_id");--> statement-breakpoint
CREATE INDEX "ledger_lines_tenant_account_idx" ON "ledger_lines" USING btree ("tenant_id","account_id");--> statement-breakpoint
CREATE INDEX "ledger_transactions_tenant_date_idx" ON "ledger_transactions" USING btree ("tenant_id","transaction_date");--> statement-breakpoint
CREATE INDEX "ledger_transactions_tenant_locked_idx" ON "ledger_transactions" USING btree ("tenant_id","is_locked");