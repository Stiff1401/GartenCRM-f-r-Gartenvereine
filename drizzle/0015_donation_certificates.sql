ALTER TABLE "tenant_settings" ADD COLUMN "exemption_notice_purpose" text;
--> statement-breakpoint
ALTER TABLE "donation_receipts" ADD COLUMN "valuation_basis" text;
--> statement-breakpoint
ALTER TABLE "donation_receipts" ADD COLUMN "waiver_confirmed" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "donation_receipts" ADD COLUMN "pdf_object_key" text;
--> statement-breakpoint
ALTER TABLE "donation_receipts" ADD COLUMN "hash_sha256" text;
