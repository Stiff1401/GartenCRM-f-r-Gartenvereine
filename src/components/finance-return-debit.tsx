"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function FinanceReturnDebit({ transactionId, invoices }: { transactionId: string; invoices: Array<{ id: string; invoiceNumber: string; allocatedCents: number }> }) {
  const [invoiceId, setInvoiceId] = useState(""); const [fee, setFee] = useState("0"); const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false); const router = useRouter();
  async function save() {
    if (!invoiceId || Number(fee) < 0) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/finance/return-debit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ transactionId, invoiceId, feeCents: Math.round(Number(fee) * 100) }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Rücklastschrift konnte nicht zugeordnet werden.");
      setMessage("Zahlung zurückgebucht; Gebühr protokolliert."); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Rücklastschrift fehlgeschlagen."); }
    finally { setBusy(false); }
  }
  const options = invoices.filter(invoice => invoice.allocatedCents > 0);
  return <div className="space-y-1"><div className="flex flex-wrap items-center gap-1"><select aria-label="Betroffene Rechnung" value={invoiceId} onChange={event => setInvoiceId(event.target.value)} className="max-w-44 rounded border px-1 py-1 text-xs"><option value="">Rechnung wählen…</option>{options.map(invoice => <option key={invoice.id} value={invoice.id}>{invoice.invoiceNumber}</option>)}</select><label className="sr-only" htmlFor={`return-fee-${transactionId}`}>Rücklastschriftgebühr in Euro</label><input id={`return-fee-${transactionId}`} aria-label="Rücklastschriftgebühr Euro" type="number" min="0" max="1000" step="0.01" value={fee} onChange={event => setFee(event.target.value)} className="w-24 rounded border px-1 py-1 text-xs"/><button type="button" disabled={!invoiceId || busy} onClick={save} className="rounded border px-2 py-1 text-xs">{busy ? "Speichert…" : "Rücklastschrift erfassen"}</button></div>{message && <span role="status" className="text-xs">{message}</span>}</div>;
}
