CREATE OR REPLACE FUNCTION prevent_locked_ledger_transaction_mutation() RETURNS trigger AS $$
BEGIN
  IF OLD.is_locked THEN
    RAISE EXCEPTION 'Festgeschriebene Buchungen sind unveränderlich';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER ledger_transactions_locked_immutable BEFORE UPDATE OR DELETE ON ledger_transactions FOR EACH ROW EXECUTE FUNCTION prevent_locked_ledger_transaction_mutation();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_locked_ledger_line_mutation() RETURNS trigger AS $$
DECLARE parent_id uuid;
DECLARE locked boolean;
BEGIN
  parent_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.transaction_id ELSE NEW.transaction_id END;
  SELECT is_locked INTO locked FROM ledger_transactions WHERE id = parent_id;
  IF COALESCE(locked, false) THEN RAISE EXCEPTION 'Positionen festgeschriebener Buchungen sind unveränderlich'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER ledger_lines_locked_immutable BEFORE INSERT OR UPDATE OR DELETE ON ledger_lines FOR EACH ROW EXECUTE FUNCTION prevent_locked_ledger_line_mutation();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION protect_locked_invoice() RETURNS trigger AS $$
BEGIN
  IF OLD.locked_at IS NOT NULL THEN
    IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Festgeschriebene Rechnungen dürfen nicht gelöscht werden'; END IF;
    IF ROW(NEW.tenant_id, NEW.billing_run_id, NEW.member_id, NEW.invoice_number, NEW.issue_date, NEW.due_date, NEW.total_amount_cents, NEW.issued_at, NEW.locked_at, NEW.hash_sha256, NEW.original_pdf_object_key, NEW.created_at)
       IS DISTINCT FROM ROW(OLD.tenant_id, OLD.billing_run_id, OLD.member_id, OLD.invoice_number, OLD.issue_date, OLD.due_date, OLD.total_amount_cents, OLD.issued_at, OLD.locked_at, OLD.hash_sha256, OLD.original_pdf_object_key, OLD.created_at) THEN
      RAISE EXCEPTION 'Inhalt einer festgeschriebenen Rechnung ist unveränderlich';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER invoices_locked_immutable BEFORE UPDATE OR DELETE ON invoices FOR EACH ROW EXECUTE FUNCTION protect_locked_invoice();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION protect_locked_invoice_line() RETURNS trigger AS $$
DECLARE parent_id uuid;
DECLARE locked_at_value timestamptz;
BEGIN
  parent_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.invoice_id ELSE NEW.invoice_id END;
  SELECT locked_at INTO locked_at_value FROM invoices WHERE id = parent_id;
  IF locked_at_value IS NOT NULL THEN RAISE EXCEPTION 'Positionen festgeschriebener Rechnungen sind unveränderlich'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER invoice_lines_locked_immutable BEFORE INSERT OR UPDATE OR DELETE ON invoice_lines FOR EACH ROW EXECUTE FUNCTION protect_locked_invoice_line();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION protect_issued_donation_receipt() RETURNS trigger AS $$
BEGIN
  IF OLD.status <> 'draft' THEN RAISE EXCEPTION 'Festgeschriebene Spendenbelege sind unveränderlich'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER donation_receipts_issued_immutable BEFORE UPDATE OR DELETE ON donation_receipts FOR EACH ROW EXECUTE FUNCTION protect_issued_donation_receipt();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_issued_credit_note_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Festgeschriebene Gutschriften sind unveränderlich';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER credit_notes_immutable BEFORE UPDATE OR DELETE ON credit_notes FOR EACH ROW EXECUTE FUNCTION prevent_issued_credit_note_mutation();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Audit-Logs sind unveränderlich';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER audit_logs_immutable BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();
