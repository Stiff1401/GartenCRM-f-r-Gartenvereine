"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function FinanceCreditNoteForm({ invoiceId, maxCents }: { invoiceId: string; maxCents: number }) {
  const [amount, setAmount] = useState(""); const [reason, setReason] = useState(""); const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false); const router = useRouter();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try { const response = await fetch("/api/finance/credit-notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ invoiceId, amountCents: Math.round(Number(amount) * 100), reason }) }); const result = await response.json() as { error?: string; number?: string }; if (!response.ok) throw new Error(result.error ?? "Gutschrift konnte nicht gespeichert werden."); setAmount(""); setReason(""); setMessage(`Gutschrift ${result.number} festgeschrieben.`); router.refresh(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Gutschrift fehlgeschlagen."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="space-y-2 rounded-lg border p-4"><h2 className="font-semibold">Gutschrift erstellen</h2><p className="text-xs text-slate-500">Die Gutschrift wird direkt festgeschrieben, als PDF archiviert und vom offenen Rechnungsbetrag abgezogen.</p><div className="flex flex-wrap gap-2"><label className="text-xs">Betrag (max. {(maxCents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" })})<input required type="number" min="0.01" max={(maxCents / 100).toFixed(2)} step="0.01" value={amount} onChange={event => setAmount(event.target.value)} className="mt-1 block w-40 rounded border px-2 py-1.5"/></label><label className="min-w-60 flex-1 text-xs">Begründung<input required minLength={3} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} placeholder="z. B. Korrektur einer Position" className="mt-1 block w-full rounded border px-2 py-1.5"/></label></div><button disabled={busy || !amount || !reason} className="rounded bg-slate-800 px-3 py-2 text-xs font-semibold text-white">{busy ? "Speichert…" : "Gutschrift festschreiben"}</button>{message && <span role="status" className="ml-2 text-xs">{message}</span>}</form>;
}
