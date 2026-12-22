ALTER TABLE "ledger_transactions" ADD COLUMN "receipt_hash_sha256" text;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_bank_transaction_evidence_mutation() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Importierte Bankumsätze dürfen nicht gelöscht werden'; END IF;
  IF ROW(NEW.tenant_id, NEW.import_id, NEW.transaction_date, NEW.amount_cents, NEW.counterparty_name, NEW.counterparty_iban, NEW.reference, NEW.fingerprint, NEW.created_at)
     IS DISTINCT FROM ROW(OLD.tenant_id, OLD.import_id, OLD.transaction_date, OLD.amount_cents, OLD.counterparty_name, OLD.counterparty_iban, OLD.reference, OLD.fingerprint, OLD.created_at) THEN
    RAISE EXCEPTION 'Ursprüngliche Bankumsätze sind unveränderlich';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER bank_transactions_evidence_immutable BEFORE UPDATE OR DELETE ON bank_transactions FOR EACH ROW EXECUTE FUNCTION prevent_bank_transaction_evidence_mutation();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_payment_allocation_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Zahlungszuordnungen sind unveränderlich; Korrekturen erfolgen über eine Gegenbuchung';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER payment_allocations_immutable BEFORE UPDATE OR DELETE ON payment_allocations FOR EACH ROW EXECUTE FUNCTION prevent_payment_allocation_mutation();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_return_debit_case_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Rücklastschriftprotokolle sind unveränderlich';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER return_debit_cases_immutable BEFORE UPDATE OR DELETE ON return_debit_cases FOR EACH ROW EXECUTE FUNCTION prevent_return_debit_case_mutation();
