CREATE OR REPLACE FUNCTION prevent_locked_ledger_transaction_mutation() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NOT OLD.is_locked AND NEW.is_locked AND NEW.receipt_object_key IS NULL AND NULLIF(btrim(NEW.receipt_reference), '') IS NULL THEN
    RAISE EXCEPTION 'Zum Festschreiben ist ein Beleg oder eine Belegreferenz erforderlich';
  END IF;
  IF OLD.is_locked THEN RAISE EXCEPTION 'Festgeschriebene Buchungen sind unveränderlich'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
